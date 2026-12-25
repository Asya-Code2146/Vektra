import * as ort from 'onnxruntime-web';

export interface OnnxModelStatus {
  modelKey: string;
  loaded: boolean;
  backend: 'wasm' | 'webgl' | 'heuristic';
}

const sessionCache = new Map<string, ort.InferenceSession>();

export async function loadOptionalOnnxModel(
  modelKey: string,
  modelUrl: string
): Promise<ort.InferenceSession | null> {
  if (sessionCache.has(modelKey)) {
    return sessionCache.get(modelKey) ?? null;
  }

  try {
    ort.env.wasm.numThreads = 1;
    const session = await ort.InferenceSession.create(modelUrl, {
      executionProviders: ['wasm'],
    });
    sessionCache.set(modelKey, session);
    return session;
  } catch {
    return null;
  }
}

export async function runOnnxFloatTensor(
  modelKey: string,
  inputName: string,
  data: Float32Array,
  dims: number[]
): Promise<Float32Array | null> {
  const session = sessionCache.get(modelKey);
  if (!session) return null;

  try {
    const tensor = new ort.Tensor('float32', data, dims);
    const results = await session.run({ [inputName]: tensor });
    const firstKey = Object.keys(results)[0];
    if (!firstKey) return null;
    const output = results[firstKey];
    if (output && output.data instanceof Float32Array) {
      return output.data;
    }
    return null;
  } catch {
    return null;
  }
}

export function getOnnxStatus(modelKey: string): OnnxModelStatus {
  const loaded = sessionCache.has(modelKey);
  return {
    modelKey,
    loaded,
    backend: loaded ? 'wasm' : 'heuristic',
  };
}
