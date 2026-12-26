import type { Router } from 'vue-router'
import type { DynamicMenu } from '@/modules/auth'
import { ROOT_LAYOUT_ROUTE } from './routes'
import { resolveView } from './views'

const dynamicRouteNames = new Set<string>()

export function registerDynamicRoutes(router: Router, menus: DynamicMenu[]): void {
  for (const menu of menus) {
    // Placeholder parent nodes (URL '#') organize the menu tree but are not pages.\n    if (menu.path && menu.path !== '/#' && !menu.path.endsWith('/#') && !router.hasRoute(menu.name)) {
      const pathAlreadyRegistered = router.getRoutes().some((route) => route.path === menu.path)

      if (!pathAlreadyRegistered) {
        router.addRoute(ROOT_LAYOUT_ROUTE, {
          path: menu.path,
          name: menu.name,
          component: resolveView(menu.component_key, menu.path),
          meta: {
            title: menu.title,
            permissions: menu.permissions ?? [],
          },
        })

        dynamicRouteNames.add(menu.name)
      }
    }

    if (menu.children?.length) {
      registerDynamicRoutes(router, menu.children)
    }
  }
}

export function resetDynamicRoutes(router: Router): void {
  for (const name of dynamicRouteNames) {
    if (router.hasRoute(name)) {
      router.removeRoute(name)
    }
  }

  dynamicRouteNames.clear()
}
