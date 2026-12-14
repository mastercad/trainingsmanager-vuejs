import Encore from '@symfony/webpack-encore';

if (!Encore.isRuntimeEnvironmentConfigured()) {
  Encore.configureRuntimeEnvironment(process.env.NODE_ENV || "dev");
}

Encore
  .setOutputPath('public/build/')
  .setPublicPath('/build')
  .cleanupOutputBeforeBuild()
  .enableSourceMaps(!Encore.isProduction())
  .enableVersioning(Encore.isProduction())
  .configureWatchOptions(function(watchOptions) {
    // enable polling and check for changes every 250ms
    // polling is useful when running Encore inside a Virtual Machine
    watchOptions.poll = 250;
  })
  .addEntry('app', './assets/js/app.js')
  .enableSassLoader()
  .enableVueLoader((options) => {
    options.compilerOptions = {compatConfig: {MODE: 2}};
  }, {version: 3, runtimeCompilerBuild: false})
  .autoProvideVariables({
    '$': 'jquery',
    'jQuery': 'jquery',
    'window.$': 'jquery',
    'window.jQuery': 'jquery',
  })
  .enableSourceMaps(!Encore.isProduction())
  .enableSingleRuntimeChunk()
;

const config = await Encore.getWebpackConfig();

config.resolve.alias = { ...config.resolve.alias, vue: '@vue/compat' };

export default config;