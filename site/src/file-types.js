// File-type glyphs from vscode-icons (MIT). https://github.com/vscode-icons/vscode-icons
import typescript from "./icons/file-types/file_type_typescript.svg?url"
import reactts from "./icons/file-types/file_type_reactts_official.svg?url"
import javascript from "./icons/file-types/file_type_js_official.svg?url"
import reactjs from "./icons/file-types/file_type_reactjs_official.svg?url"
import python from "./icons/file-types/file_type_python.svg?url"
import swift from "./icons/file-types/file_type_swift.svg?url"
import css from "./icons/file-types/file_type_css2.svg?url"
import scss from "./icons/file-types/file_type_scss.svg?url"
import sass from "./icons/file-types/file_type_sass.svg?url"
import less from "./icons/file-types/file_type_less.svg?url"
import html from "./icons/file-types/file_type_html.svg?url"
import json from "./icons/file-types/file_type_json_official.svg?url"
import markdown from "./icons/file-types/file_type_markdown.svg?url"
import mdx from "./icons/file-types/file_type_mdx.svg?url"
import vue from "./icons/file-types/file_type_vue.svg?url"
import svelte from "./icons/file-types/file_type_svelte.svg?url"
import go from "./icons/file-types/file_type_go.svg?url"
import rust from "./icons/file-types/file_type_rust.svg?url"
import ruby from "./icons/file-types/file_type_ruby.svg?url"
import java from "./icons/file-types/file_type_java.svg?url"
import kotlin from "./icons/file-types/file_type_kotlin.svg?url"
import shell from "./icons/file-types/file_type_shell.svg?url"
import yaml from "./icons/file-types/file_type_yaml.svg?url"
import toml from "./icons/file-types/file_type_toml.svg?url"
import xml from "./icons/file-types/file_type_xml.svg?url"
import sql from "./icons/file-types/file_type_sql.svg?url"
import c from "./icons/file-types/file_type_c.svg?url"
import cheader from "./icons/file-types/file_type_cheader.svg?url"
import cpp from "./icons/file-types/file_type_cpp.svg?url"
import cppheader from "./icons/file-types/file_type_cppheader.svg?url"
import php from "./icons/file-types/file_type_php.svg?url"
import dart from "./icons/file-types/file_type_dartlang.svg?url"
import csharp from "./icons/file-types/file_type_csharp.svg?url"
import graphql from "./icons/file-types/file_type_graphql.svg?url"

// Compact glyphs: the TSX/JSX letter-wordmarks and the CSS "CSS" tile are skipped
// in favor of the React atom and the CSS shield, which still read at 30px.
const FILE_TYPE_ICONS = {
  ts: typescript,
  mts: typescript,
  cts: typescript,
  tsx: reactts,
  js: javascript,
  mjs: javascript,
  cjs: javascript,
  jsx: reactjs,
  py: python,
  pyi: python,
  pyw: python,
  swift,
  css,
  scss,
  sass,
  less,
  html,
  htm: html,
  json,
  jsonc: json,
  json5: json,
  md: markdown,
  markdown,
  mdown: markdown,
  mkd: markdown,
  mdx,
  vue,
  svelte,
  go,
  rs: rust,
  rb: ruby,
  java,
  kt: kotlin,
  kts: kotlin,
  sh: shell,
  bash: shell,
  zsh: shell,
  yml: yaml,
  yaml,
  toml,
  xml,
  sql,
  c,
  h: cheader,
  cpp,
  cc: cpp,
  cxx: cpp,
  hpp: cppheader,
  hh: cppheader,
  php,
  dart,
  cs: csharp,
  gql: graphql,
  graphql,
}

export function fileTypeIcon(name) {
  const key = String(name || "").replace(/^\./, "").toLowerCase()
  return FILE_TYPE_ICONS[key] || null
}
