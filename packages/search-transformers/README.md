# @pureform-docs/search-transformers

Local semantic and hybrid `SearchEngine` adapter for `pureform-docs`, backed by [`@huggingface/transformers`](https://huggingface.co/docs/transformers.js).

Works in both **Node/Bun** (build-time indexing in `@pureform-docs/vite`) and **browsers** (lazy WASM/WebGPU query embedding for static sites with zero backend).

## Install

```sh
bun add @pureform-docs/search-transformers @huggingface/transformers
```

## Usage

```ts
import { createTransformersHybridSearchEngine } from "@pureform-docs/search-transformers";

export const searchEngine = createTransformersHybridSearchEngine({
    semanticMode: "non-blocking",
});
```
