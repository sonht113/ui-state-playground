export default {
  // One after the other, because both write to the same file.
  '*.{js,ts,tsx,vue}': ['eslint --fix --max-warnings 0 --no-warn-ignored', 'prettier --write'],
  '*.{css,html,json,md,yaml,yml}': 'prettier --write',
}
