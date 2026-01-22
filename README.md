# uni-router

一个兼容 Vue Router API 的 UniApp 路由库。

## 特性

- **Vue Router 兼容 API**: 支持 `push`, `replace`, `beforeEach`, `afterEach` 等方法。
- **UniApp 原生拦截**: 自动拦截 `uni.navigateTo`, `uni.redirectTo` 等原生 API 调用，确保路由守卫被触发。
- **TypeScript 支持**: 提供完整的类型定义。
- **原生参数支持**: 完美透传 `animationType`, `success`, `fail` 等原生选项。

## 使用方法

### 1. 安装

```bash
npm install uni-router
# 或者
yarn add uni-router
# 或者
pnpm add uni-router
```

### 2. 配置

#### 基础用法（手动配置）

```typescript
// router/index.ts
import { createRouter, createUniHistory } from 'uni-router'

const router = createRouter({
  history: createUniHistory(),
  routes: [
    // 路由路径必须与 pages.json 中的路径一致
    { path: '/pages/index/index', name: 'Home' },
    { path: '/pages/about/about', name: 'About' }
  ]
})

// ... 全局守卫配置同下 ...
```

#### 进阶用法（自动读取 pages.json）

如果你希望自动从 `pages.json` 生成路由配置，可以使用以下方式（需要确保你的构建工具支持导入 JSON，如 Vite/Webpack）：

```typescript
// router/index.ts
import { createRouter, createUniHistory } from 'uni-router'
import pagesJson from '@/pages.json' // 确保你的 tsconfig.json 启用了 resolveJsonModule

// 辅助函数：将 pages.json 转换为路由数组
function buildRoutes(pagesJson: any) {
  const routes = []
  
  // 1. 处理主包
  pagesJson.pages.forEach((page: any) => {
    routes.push({
      path: `/${page.path}`,
      name: page.style?.navigationBarTitleText || page.path,
      // 你可以在这里添加 meta 信息
      meta: page.style
    })
  })

  // 2. 处理分包
  if (pagesJson.subPackages) {
    pagesJson.subPackages.forEach((sub: any) => {
      const root = sub.root
      sub.pages.forEach((page: any) => {
        routes.push({
          path: `/${root}/${page.path}`,
          name: page.style?.navigationBarTitleText || `${root}/${page.path}`,
          meta: page.style
        })
      })
    })
  }

  return routes
}

const router = createRouter({
  history: createUniHistory(),
  routes: buildRoutes(pagesJson)
})

// 全局前置守卫
router.beforeEach((to, from, next) => {
  console.log('全局守卫:', to.path)
  next()
})

export default router
```

### 3. 挂载

```typescript
// main.ts
import { createSSRApp } from 'vue'
import App from './App.vue'
import router from './router'

export function createApp() {
  const app = createSSRApp(App)
  app.use(router)
  return {
    app
  }
}
```

### 4. 在组件中使用

```typescript
// Options API
this.$router.push('/pages/about/about')

// Composition API
import { useRouter } from 'uni-router'
const router = useRouter()

// 使用标准 Router API 跳转
router.push({ name: 'About' })

// 或者直接使用原生 API - 它也会被拦截并触发守卫！
uni.navigateTo({ url: '/pages/about/about' })
```

## 注意事项

### 1. 移除的功能
为了适配 UniApp 的原生页面管理机制，以下 Vue Router 功能已被移除或不推荐使用：
- **`<router-view>` 和 `<router-link>`**: UniApp 使用原生的页面栈和组件跳转，因此这两个组件不再需要也不再支持。请直接配置 `pages.json` 并使用 API 跳转。
- **Hash 和 HTML5 History 模式**: 仅支持 `createUniHistory`，因为 UniApp 的路由是基于原生页面栈的。

### 2. 原生拦截机制
本库使用了 `uni.addInterceptor` 对以下原生方法进行了全局拦截：
- `uni.navigateTo`
- `uni.redirectTo`
- `uni.reLaunch`
- `uni.switchTab`
- `uni.navigateBack`

**这意味着：**
- 即使你直接调用 `uni.navigateTo({ url: '...' })`，也会触发 `router.beforeEach` 等守卫。
- 请勿在 `beforeEach` 中直接调用 `uni.navigateTo` 等原生方法，否则会被再次拦截（虽然内部做了防死循环处理，但建议统一使用 `router.push` 等方法）。
- 如果需要在守卫中放行，请务必调用 `next()`。

### 3. 参数与动画支持
拦截器会完整透传原生 API 的参数。
例如：
```typescript
// 下面的 animationType 和 success 回调都会生效
uni.navigateTo({
  url: '/pages/test/test',
  animationType: 'pop-in',
  animationDuration: 300,
  success: (res) => console.log('success', res)
})
```
或者使用 Router API (通过 state 传递额外参数):
```typescript
router.push({
  path: '/pages/test/test',
  state: {
    animationType: 'pop-in',
    animationDuration: 300,
    success: (res) => console.log('success', res)
  }
})
```

### 4. 路由匹配
- `router` 配置中的 `path` 必须与 `pages.json` 中定义的路径一致。
- 建议统一使用绝对路径（如 `/pages/index/index`），以确保匹配准确。
