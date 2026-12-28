import { defineConfig } from 'vite';
// 相对路径：dist 可直接丢到任意静态目录 / OBS 浏览器源
export default defineConfig({ base: './', build: { target: 'es2022', chunkSizeWarningLimit: 1500, assetsInlineLimit: 100000 } });
