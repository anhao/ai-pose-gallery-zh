#!/usr/bin/env bash
# 构建 Cloudflare Pages 需要的发布目录 dist/（React + Vite + 静态图片数据）。
set -euo pipefail

cd "$(dirname "$0")/.."

if [ ! -d "node_modules" ]; then
  if command -v pnpm >/dev/null 2>&1; then
    pnpm install --frozen-lockfile
  else
    npm install
  fi
fi

if command -v pnpm >/dev/null 2>&1; then
  pnpm build
else
  npm run build
fi

cp -R _headers robots.txt sitemap.xml og-cover.jpg thumbs img dist/

# 只发布前端实际请求的数据文件（src/api/gallery.ts 与 src/i18n/index.ts 里的 fetch 路径）。
# data/ 全量 32 个文件 7.3 MB，其中 20 个（2.4 MB）从未被请求：源站元数据（pose.json / costume.json /
# portrait.json / meta*.json / *-meta*.json / portrait-ranking.json）、翻译对照表 translations.csv，
# 以及 charadb / gia-anime / shisei 快照（这些数据集的图片本来就从原站在线加载）。
APP_DATA=(
  data/pose-zh.json
  data/costume-zh.json
  data/costume-anime-zh.json
  data/costume-gia-anime-zh.json
  data/costume-shisei-zh.json
  data/portrait-zh.json
  data/character-zh.json
  data/i18n/en/poses.json
  data/i18n/en/costumes.json
  data/i18n/en/characters.json
  data/i18n/en/terms.json
  data/i18n/th/poses.json
  data/i18n/th/costumes.json
  data/i18n/th/characters.json
  data/i18n/th/terms.json
  data/i18n/ko/poses.json
  data/i18n/ko/costumes.json
  data/i18n/ko/characters.json
  data/i18n/ko/terms.json
)
for f in "${APP_DATA[@]}"; do
  mkdir -p "dist/$(dirname "$f")"
  cp "$f" "dist/$f"
done

echo "dist ready:"
du -sh dist
find dist -type f | wc -l
