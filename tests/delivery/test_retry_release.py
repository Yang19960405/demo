import importlib.util
import io
from pathlib import Path
import tempfile
import unittest
import urllib.request
from unittest.mock import patch

spec = importlib.util.spec_from_file_location('retry_release', Path(__file__).resolve().parents[2] / 'deploy/bootstrap/retry-release.py')
retry = importlib.util.module_from_spec(spec)
spec.loader.exec_module(retry)


class Response(io.BytesIO):
    def __init__(self, data, status=200, headers=None):
        super().__init__(data)
        self.status = status
        self.headers = headers or {}


class Interrupted(Response):
    def __init__(self):
        super().__init__(b'ab')
        self.first = True

    def read(self, size=-1):
        if self.first:
            self.first = False
            return super().read(size)
        raise OSError('synthetic disconnect')


class RetryTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.target = Path(self.temp.name) / 'asset'

    def download(self, responses, size=4):
        with patch.object(retry.urllib.request, 'build_opener') as factory, patch.object(retry.time, 'sleep'):
            opener = factory.return_value
            opener.open.side_effect = responses
            retry.download_asset({'id': 123, 'size': size}, 'synthetic-token', self.target, lambda *a, **kw: None)
            return opener

    def test_redirect_strips_credentials_and_keeps_range(self):
        request = urllib.request.Request('https://api.github.com/repos/a/b/releases/assets/1', headers={'Authorization': 'Bearer synthetic', 'Range': 'bytes=2-'})
        redirected = retry.AssetRedirect().redirect_request(request, None, 302, 'Found', {}, 'https://release-assets.githubusercontent.com/synthetic')
        self.assertIsNone(redirected.get_header('Authorization'))
        self.assertEqual(redirected.get_header('Range'), 'bytes=2-')

    def test_untrusted_redirects_are_refused(self):
        request = urllib.request.Request('https://api.github.com/example')
        for url in ['http://github.com/a', 'https://evil.example/a', 'https://github.com:8443/a', 'https://user@github.com/a']:
            with self.subTest(url=url), self.assertRaises(retry.DownloadError):
                retry.AssetRedirect().redirect_request(request, None, 302, 'Found', {}, url)

    def test_asset_binds_release_name_and_size(self):
        release = {'tag_name': retry.RELEASE, 'assets': [{'id': 123, 'name': 'release.sig', 'size': 64}]}
        self.assertEqual(retry.select_asset(release, retry.RELEASE, 'release.sig', 64)['id'], 123)
        for tag, name, limit in [('ledger-1-aaaaaaaaaaaa', 'release.sig', 64), (retry.RELEASE, 'other', 64), (retry.RELEASE, 'release.sig', 63)]:
            with self.assertRaises(retry.DownloadError):
                retry.select_asset(release, tag, name, limit)

    def test_resume_preserves_bytes_and_requests_exact_offset(self):
        opener = self.download([Interrupted(), Response(b'cd', 206, {'Content-Range': 'bytes 2-3/4'})])
        self.assertEqual(self.target.read_bytes(), b'abcd')
        self.assertEqual(opener.open.call_args_list[1].args[0].get_header('Range'), 'bytes=2-')

    def test_ignored_range_restarts_instead_of_appending(self):
        self.download([Interrupted(), Response(b'abcd')])
        self.assertEqual(self.target.read_bytes(), b'abcd')

    def test_wrong_range_and_oversized_response_leave_no_output(self):
        for responses in [[Interrupted(), Response(b'cd', 206, {'Content-Range': 'bytes 0-1/4'})], [Response(b'abcde')]]:
            with self.assertRaises(retry.DownloadError):
                self.download(responses)
            self.assertFalse(self.target.exists())

    def test_exhausted_download_does_not_leave_partial_file(self):
        with self.assertRaises(retry.DownloadError):
            self.download([OSError('synthetic')] * 4)
        self.assertFalse(self.target.exists())

    def test_latest_does_not_switch_to_another_release(self):
        class Base:
            def latest(self):
                return {'tag_name': 'ledger-99-aaaaaaaaaaaa'}
        with self.assertRaises(retry.DownloadError):
            retry.client_type(Base)().latest()


if __name__ == '__main__':
    unittest.main()
