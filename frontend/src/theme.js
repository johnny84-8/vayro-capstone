const lightPalette = {
  green: '#103C34', green2: '#174D42', lime: '#E2F779', paper: '#F6F7F2',
  ink: '#12352D', muted: '#71827D', line: '#E1E8E0', white: '#FFFFFF', surface: '#FFFFFF',
  paleGreen: '#EAF2E9', amber: '#9B6A16', paleAmber: '#FFF3D8', red: '#A63E39', paleRed: '#FBE9E7'
};

const darkPalette = {
  green: '#103C34', green2: '#83C6AD', lime: '#E2F779', paper: '#101A17',
  ink: '#EDF5F0', muted: '#A2B2AB', line: '#2C4038', white: '#FFFFFF', surface: '#182720',
  paleGreen: '#203A30', amber: '#E7BC63', paleAmber: '#392F1C', red: '#F09289', paleRed: '#3B2423'
};

export const colors = { ...lightPalette };

export function applyColorMode(mode) {
  Object.assign(colors, mode === 'dark' ? darkPalette : lightPalette);
  return mode === 'dark' ? 'dark' : 'light';
}
