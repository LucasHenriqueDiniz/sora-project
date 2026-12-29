const fs = require("node:fs");
const path = require("node:path");
const { withGradleProperties } = require("expo/config-plugins");

/** The packed story gives the app its name, and an id of its own, so two stories can live on one phone. */
function packedTitle() {
  try {
    return JSON.parse(fs.readFileSync(path.join(__dirname, "story", "story.json"), "utf8")).story.title;
  } catch {
    return null;
  }
}

/** Android only plays a moving webp when the app asks for it. */
const withMovingPictures = (config) =>
  withGradleProperties(config, (made) => {
    const key = "expo.webp.animated";
    made.modResults = [...made.modResults.filter((one) => one.key !== key), { type: "property", key, value: "true" }];
    return made;
  });

/** The rest is in app.json. The editor sets SORA_BASE_URL when it builds the engine to run inside itself. */
module.exports = ({ config }) => {
  const name = packedTitle() ?? config.name;
  const id = name.normalize("NFD").toLowerCase().replace(/[^a-z0-9]/g, "") || "story";
  return withMovingPictures({
    ...config,
    name,
    android: { ...config.android, package: `com.soraengine.${/^[a-z]/.test(id) ? id : `s${id}`}` },
    ios: { ...config.ios, bundleIdentifier: `com.soraengine.${/^[a-z]/.test(id) ? id : `s${id}`}` },
    experiments: { ...config.experiments, baseUrl: process.env.SORA_BASE_URL ?? "" },
  });
};
