// These plugins do not work with TypeScript 7 yet. This package gives them TypeScript 6, while
// the rest of the repository keeps TypeScript 7. Move them to the root once they support it.
export { default as react } from 'eslint-plugin-react-x'
export { default as tseslint } from 'typescript-eslint'
