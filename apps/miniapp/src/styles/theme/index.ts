// Taro replaces TARO_ENV at compile time; each platform only bundles its adapter.
if (process.env.TARO_ENV === 'h5') {
  require('./generated.h5.scss');
} else {
  require('./generated.scss');
}
