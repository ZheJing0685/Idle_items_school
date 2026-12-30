import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';
import { VitePWA } from 'vite-plugin-pwa';
import { readdirSync } from 'node:fs';
import { resolve } from 'path';
import AutoImport from 'unplugin-auto-import/vite';
import Components from 'unplugin-vue-components/vite';
import { ElementPlusResolver } from 'unplugin-vue-components/resolvers';

export default defineConfig(({ mode }) => {
  const backend = process.env.CAMPUS_BACKEND || 'http://localhost:7000';
  const isGitHubPages = mode === 'production';
  const base = process.env.VITE_BASE || (isGitHubPages ? '/Idle_items_school/' : '/');
  const elementPlus = ElementPlusResolver({ importStyle: 'css' });
  const componentDir = new URL('./components/', import.meta.resolve('element-plus'));
  return {
    base,
    optimizeDeps: {
      include: ['element-plus/es'],
      // Vite 按完整导入路径匹配样式入口，避免首次访问懒加载页面时重新预构建。
      exclude: readdirSync(componentDir, { withFileTypes: true })
        .filter(entry => entry.isDirectory())
        .map(entry => `element-plus/es/components/${entry.name}/style/css`),
    },
    esbuild: {
      charset: 'utf8',
    },
    plugins: [
      vue(),
      AutoImport({
        resolvers: [elementPlus],
        imports: ['vue', 'vue-router', 'vue-i18n'],
        dts: 'src/auto-imports.d.ts'
      }),
      Components({
        resolvers: [elementPlus],
        dts: 'src/components.d.ts'
      }),
      !isGitHubPages && VitePWA({
        registerType: 'autoUpdate',
        includeAssets: ['favicon.svg'],
        manifest: {
          name: '闲物校园',
          short_name: '闲物校园',
          description: '面向在校学生的安全高效闲置物品交易平台',
          theme_color: '#087967',
          background_color: '#f5fafc',
          display: 'standalone',
          scope: '/',
          start_url: '/',
          icons: [
            {
              src: './pwa-192x192.png',
              sizes: '192x192',
              type: 'image/png'
            },
            {
              src: './pwa-512x512.png',
              sizes: '512x512',
              type: 'image/png'
            },
            {
              src: './pwa-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any maskable'
            }
          ]
        },
        workbox: {
          globPatterns: ['**/*.{js,css,html,svg,png,ico,woff,woff2}'],
          runtimeCaching: [
            {
              urlPattern: /^https?:\/\/.*\/api\/(?:admin\/)?categories\/feedback(?:[/?]|$)/i,
              handler: 'NetworkOnly'
            },
            {
              urlPattern: /^https?:\/\/.*\/api\/.*/i,
              handler: 'NetworkFirst',
              options: {
                cacheName: 'api-cache',
                expiration: {
                  maxEntries: 100,
                  maxAgeSeconds: 60 * 60
                }
              }
            },
            {
              urlPattern: /^https?:\/\/.*\/uploads\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'upload-cache',
                expiration: {
                  maxEntries: 50,
                  maxAgeSeconds: 60 * 60 * 24 * 7
                }
              }
            }
          ]
        }
      }),
    ].filter(Boolean),
    server: {
      // 浏览器回归无需热更新，避免 WebKit 在退出时等待开发服务器的长连接。
      hmr: mode === 'e2e' ? false : undefined,
      host: '0.0.0.0',
      port: 5173,
      strictPort: true,
      allowedHosts: ['.monkeycode-ai.online'],
      proxy: {
        '/ws-native': { target: backend, ws: true },
        '/api': {
          target: backend,
          changeOrigin: true
        },
        '/uploads': {
          target: backend,
          changeOrigin: true
        }
      }
    },
    build: {
      emptyOutDir: true,
      minify: 'esbuild',
      rollupOptions: {
        output: {
          manualChunks(id: string): string | undefined {
            if (!id.includes('node_modules')) return;
            if (/[\\/]node_modules[\\/](vue|vue-router|pinia)[\\/]/.test(id)) {
              return 'vue-vendor';
            }
            // Element Plus 由路由引用关系分包。统计页的图表与渲染引擎分别缓存。
            return id.match(/[\\/]node_modules[\\/](echarts|zrender)[\\/]/)?.[1];
          },
          assetFileNames: (assetInfo) => {
            if (assetInfo.name && String(assetInfo.name).endsWith('.css')) {
              return 'assets/[name]-[hash].css';
            }
            return 'assets/[name]-[hash][extname]';
          },
          chunkFileNames: 'assets/[name]-[hash].js',
          entryFileNames: 'assets/[name]-[hash].js',
        },
      },
    },
    resolve: {
      alias: {
        '@': resolve(__dirname, 'src')
      }
    }
  }})
