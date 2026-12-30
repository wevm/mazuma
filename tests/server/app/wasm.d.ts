// A Worker imports a compiled library.
declare module '*.wasm' {
  const module: WebAssembly.Module
  export default module
}
