#!/usr/bin/env python3
"""One-off API transport for the existing signed release; no installed agent edits."""
import importlib
import json
import os
import subprocess
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

RELEASE = 'ledger-54-4818f685cbe0'
REPOSITORY = 'Yang19960405/demo'
NAMES = {'release.json', 'release.sig', 'ledger.tar.gz'}
HOSTS = {'api.github.com', 'github.com', 'release-assets.githubusercontent.com', 'objects.githubusercontent.com'}


class DownloadError(Exception):
    pass


class AssetRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, request, fp, code, msg, headers, newurl):
        parsed = urllib.parse.urlsplit(newurl)
        if parsed.scheme != 'https' or parsed.hostname not in HOSTS or parsed.username or parsed.password or parsed.port not in (None, 443):
            raise DownloadError('附件重定向目标不可信')
        redirected = super().redirect_request(request, fp, code, msg, headers, newurl)
        if redirected is not None:
            redirected.remove_header('Authorization')
        return redirected


def select_asset(release, tag, name, limit):
    if tag != RELEASE or release.get('tag_name') != tag or name not in NAMES or release.get('draft') or release.get('prerelease'):
        raise DownloadError('只允许接续指定正式发布')
    assets = [a for a in release.get('assets', []) if a.get('name') == name]
    if len(assets) != 1:
        raise DownloadError('发布附件不存在或重复')
    asset = assets[0]
    if type(asset.get('id')) is not int or asset['id'] <= 0 or type(asset.get('size')) is not int or not 0 < asset['size'] <= limit:
        raise DownloadError('附件标识或大小无效')
    return asset


def download_asset(asset, token, target, progress=print):
    target = Path(target)
    if target.exists():
        raise DownloadError('下载目标已经存在')
    opener = urllib.request.build_opener(AssetRedirect())
    deadline = time.monotonic() + 20 * 60
    last_report = 0
    target.touch(mode=0o600, exist_ok=False)
    try:
        for attempt in range(4):
            offset = target.stat().st_size
            headers = {'Authorization': 'Bearer ' + token, 'Accept': 'application/octet-stream',
                       'User-Agent': 'store-ledger-api-recovery', 'Cache-Control': 'no-cache',
                       'X-GitHub-Api-Version': '2022-11-28'}
            if offset:
                headers['Range'] = 'bytes=' + str(offset) + '-'
            url = 'https://api.github.com/repos/' + REPOSITORY + '/releases/assets/' + str(asset['id']) + '?recovery=' + str(time.time_ns())
            try:
                with opener.open(urllib.request.Request(url, headers=headers), timeout=30) as response:
                    if response.status == 206:
                        expected = f"bytes {offset}-{asset['size'] - 1}/{asset['size']}"
                        if response.headers.get('Content-Range') != expected:
                            raise DownloadError('断点响应范围不符合附件大小')
                    elif response.status == 200:
                        # Some GitHub routes ignore Range. Restart rather than concatenate.
                        offset = 0
                    else:
                        raise DownloadError('附件响应状态无效')
                    with target.open('ab' if offset else 'wb') as output:
                        total = offset
                        while True:
                            if time.monotonic() > deadline:
                                raise DownloadError('API下载达到20分钟上限，尚未停止应用')
                            block = response.read(64 * 1024)
                            if not block:
                                break
                            total += len(block)
                            if total > asset['size']:
                                raise DownloadError('下载超过附件大小')
                            output.write(block)
                            if total - last_report >= 5 * 1024 * 1024:
                                progress(f"下载进度：{total // (1024 * 1024)}/{asset['size'] // (1024 * 1024)} MB", flush=True)
                                last_report = total
                if target.stat().st_size != asset['size']:
                    raise OSError('incomplete response')
                return
            except (OSError, urllib.error.URLError):
                if attempt == 3 or time.monotonic() > deadline:
                    raise DownloadError('GitHub API附件通道仍不可用，保留现有应用') from None
                progress('下载中断，尝试接续同一附件…', flush=True)
                time.sleep(2)
    except Exception:
        target.unlink(missing_ok=True)
        raise


def client_type(base):
    class ApiGitHub(base):
        def latest(self):
            release = super().latest()
            if release.get('tag_name') != RELEASE:
                raise DownloadError('最新发布已变化，停止接续旧版本')
            return release

        def download(self, tag, name, target, limit):
            release = self.latest()
            asset = select_asset(release, tag, name, limit)
            download_asset(asset, self.token, target)
    return ApiGitHub


def main():
    if os.geteuid() != 0:
        raise DownloadError('请在root控制台运行')
    # Read only the same PATH/PM2_HOME as the existing unit; never print config or tokens.
    import shlex
    unit = subprocess.run(['systemctl', 'show', 'ledger-delivery.service', '--property=Environment', '--value'],
                          check=True, capture_output=True, text=True).stdout
    for item in shlex.split(unit):
        key, sep, value = item.partition('=')
        if sep and key in ('PATH', 'PM2_HOME'):
            os.environ[key] = value
    source = Path('/opt/store-ledger-delivery/current').resolve(strict=True)
    if not source.is_dir() or not (source / 'agent.py').is_file():
        raise DownloadError('没有找到已安装的发布代理')
    sys.path.insert(0, str(source))
    agent = importlib.import_module('agent')
    github = importlib.import_module('github')
    cfg = agent.load_config('/etc/store-ledger/delivery.json')
    client = client_type(github.GitHub)(cfg['tokenFile'])
    # The existing lock, signature, archive hash, baseline, backups and health gates stay authoritative.
    deadline = time.monotonic() + 16 * 60
    while True:
        result = agent.Agent(cfg, github=client).tick()
        if result.get('status') != 'busy' or time.monotonic() >= deadline:
            break
        print('自动任务仍在运行，等锁释放后接续…', flush=True)
        time.sleep(15)
    print(json.dumps(result, ensure_ascii=False), flush=True)
    return 0 if result.get('status') in ('deployed', 'unchanged') else 1


if __name__ == '__main__':
    try:
        sys.exit(main())
    except Exception as error:
        message = str(error) if isinstance(error, DownloadError) else '接续未完成；未输出私有配置或原始错误'
        print(json.dumps({'status': 'blocked', 'message': message}, ensure_ascii=False), file=sys.stderr)
        sys.exit(1)
