const { resolve } = require('node:path');
const { designWidth, deviceRatio } = require('./theme.generated.json');
const isH5 = process.env.TARO_ENV === 'h5';
module.exports = {
  projectName: 'store-ledger', date: '2026-11-23',
  designWidth, deviceRatio,
  sourceRoot: 'src', outputRoot: isH5 ? 'dist-h5' : 'dist', framework: 'react', compiler: 'webpack5',
  cache: { enable: false },
  env: { TARO_APP_API_BASE_URL: JSON.stringify(process.env.TARO_APP_API_BASE_URL ?? (isH5 ? '' : 'http://127.0.0.1:3000')) },
  alias: { '@': resolve(__dirname, '../src') },
  copy: { patterns: isH5 ? [] : [...['button', 'popup', 'icon', 'info', 'loading', 'overlay', 'transition', 'common', 'mixins', 'wxs'].map(directory => ({
    from: resolve(__dirname, '../node_modules/@vant/weapp/lib', directory), to: resolve(__dirname, '../dist/vendor/vant', directory),
  })), { from: resolve(__dirname, '../node_modules/@vant/weapp/LICENSE'), to: resolve(__dirname, '../dist/vendor/vant/LICENSE') }] },
  mini: { postcss: { pxtransform: { enable: true, config: { onePxTransform: false } } } },
  h5: {
    publicPath: '/', staticDirectory: 'static', router: { mode: 'hash' }, useHtmlComponents: true,
    webpackChain(chain) {
      // Taro's virtual boot entry contains ESM even though its tool config is CommonJS.
      chain.module.rule('h5-boot').test(/app\.boot\.js$/).type('javascript/auto');
    },
    devServer: {
      host: '0.0.0.0', port: Number(process.env.H5_PORT || '5173'), allowedHosts: 'all',
      proxy: { '/api': { target: process.env.H5_API_PROXY_TARGET || 'http://127.0.0.1:3000', changeOrigin: true } },
    },
  },
};
