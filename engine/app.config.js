/** Everything lives in app.json. The editor sets SORA_BASE_URL when it builds the engine to run inside itself. */
module.exports = ({ config }) => ({
  ...config,
  experiments: { ...config.experiments, baseUrl: process.env.SORA_BASE_URL ?? "" },
});
