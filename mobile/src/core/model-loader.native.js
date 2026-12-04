// Native implementation intentionally excludes onnxruntime-web.
// The web runtime ships a browser/WASM bundle with dynamic imports that Metro
// cannot transform for Android. Native inference must use a React Native
// compatible ONNX runtime adapter before it is enabled on device.

export class EdgeModelLoader {
  constructor(db) {
    this.db = db;
    this._sessions = new Map();
  }

  async loadModel() {
    throw new Error(
      'On-device ONNX inference is not available in the native app build. ' +
      'Use the supported server inference path until a native ONNX runtime is integrated.'
    );
  }

  async predict() {
    throw new Error('No native ONNX model session is available.');
  }

  unloadModel(modelId) {
    this._sessions.delete(modelId);
  }
}
