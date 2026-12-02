export {
  createPkceAuthRequest,
  exchangeAuthorizationCode,
  extractBpmFromText,
  extractKeyFromText,
  fetchAuthenticatedCatalog,
  formatSoundCloudTagList,
  loadLocalSession,
  normalizeSoundCloudTrack,
  parseHydrationOrExportPayload,
  parseSoundCloudTagList,
  saveLocalSession,
  syncAlbumToSoundCloud
} from "./soundcloud-client.mjs";

export {
  classifyCatalog,
  classifyOriginalTrack,
  cleanTrackTitle,
  formatDuration
} from "./original-detector.mjs";

export {
  inspectAudioMaster,
  inspectCoverArt,
  matchTracksToLocalMasters,
  normalizeMatchTokens,
  parseFlacHeader,
  parseWavHeader,
  scanLocalMastersDirectory,
  sha256File
} from "./local-matcher.mjs";

export {
  buildSeoTags,
  classifyReleaseFormat,
  exportAlbumReleasePackage,
  generateAlbumProposals,
  inferGenreFamily,
  sequenceAlbumTracks,
  toCamelotKey,
  validateAlbumReleasePackage
} from "./album-seo-engine.mjs";

export {
  createDemoCatalogAndMasters,
  writeSyntheticPngHeader,
  writeSyntheticWav
} from "./demo-fixture.mjs";
