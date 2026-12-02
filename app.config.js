// app.json stays the source of truth (version scripts and CI read it).
// APP_VARIANT=development turns it into the dev build: its own package, name and
// scheme, so it installs next to the production app instead of replacing it.
module.exports = ({ config }) => {
  if (process.env.APP_VARIANT !== 'development') return config;
  return {
    ...config,
    name: `${config.name} (Dev)`,
    scheme: `${config.scheme}dev`,
    android: { ...config.android, package: `${config.android.package}.dev` },
    ios: {
      ...config.ios,
      bundleIdentifier: config.ios?.bundleIdentifier && `${config.ios.bundleIdentifier}.dev`,
    },
  };
};
