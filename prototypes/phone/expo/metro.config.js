const path = require('node:path')
const { getDefaultConfig } = require('expo/metro-config')

const repository = path.resolve(__dirname, '../../..')
const config = getDefaultConfig(__dirname)
config.watchFolders = [path.join(repository, 'prototypes/phone/shared'), path.join(repository, 'node_modules/smartcube-web-bluetooth')]
config.resolver.nodeModulesPaths = [path.join(__dirname, 'node_modules')]
config.resolver.resolveRequest = (context, name, platform) => {
  if (name === 'three' || name === 'three/webgpu') return { type: 'sourceFile', filePath: path.join(__dirname, 'node_modules/three/build/three.webgpu.js') }
  if (name === 'rxjs' || name === 'aes-js') return context.resolveRequest({ ...context, originModulePath: path.join(__dirname, 'index.ts') }, name, platform)
  return context.resolveRequest(context, name, platform)
}
module.exports = config
