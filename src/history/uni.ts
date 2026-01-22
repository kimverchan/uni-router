import {
  RouterHistory,
  NavigationCallback,
  START,
  HistoryState,
  NavigationType,
  NavigationDirection,
  NavigationInformation,
  normalizeBase,
  createHref,
  HistoryLocation,
} from './common'

export let isRouterNavigation = false
export function setRouterNavigation(value: boolean) {
  isRouterNavigation = value
}

/**
 * Creates a uni-app based history.
 *
 * @param base - Base applied to all urls, defaults to '/'
 * @returns a history object that can be passed to the router constructor
 */
export function createUniHistory(base: string = ''): RouterHistory {
  let listeners: NavigationCallback[] = []
  let queue: [url: HistoryLocation, state: HistoryState][] = [[START, {}]]
  let position: number = 0
  base = normalizeBase(base)

  function setLocation(location: HistoryLocation, state: HistoryState = {}) {
    position++
    if (position !== queue.length) {
      // we are in the middle, we remove everything from here in the queue
      queue.splice(position)
    }
    queue.push([location, state])
  }

  function triggerListeners(
    to: HistoryLocation,
    from: HistoryLocation,
    { direction, delta }: Pick<NavigationInformation, 'direction' | 'delta'>
  ): void {
    const info: NavigationInformation = {
      direction,
      delta,
      type: NavigationType.pop,
    }
    for (const callback of listeners) {
      callback(to, from, info)
    }
  }

  const routerHistory: RouterHistory = {
    // rewritten by Object.defineProperty
    location: START,
    // rewritten by Object.defineProperty
    state: {},
    base,
    createHref: createHref.bind(null, base),

    replace(to, state?: HistoryState) {
      // remove current entry and decrement position
      queue.splice(position--, 1)
      setLocation(to, state)
      
      // UniApp integration
      isRouterNavigation = true
      // @ts-ignore
      const uniOptions = state || {}
      const type = uniOptions.__type
      delete uniOptions.__type

      const options = {
        url: to as string,
        ...uniOptions,
        complete: () => {
          isRouterNavigation = false
        },
        fail: (err) => {
            isRouterNavigation = false
            console.error('uni action failed', err)
        }
      }

      if (type === 'switchTab') {
        // @ts-ignore
        uni.switchTab(options)
      } else if (type === 'reLaunch') {
        // @ts-ignore
        uni.reLaunch(options)
      } else {
        // @ts-ignore
        uni.redirectTo(options)
      }
    },

    push(to, state?: HistoryState) {
      setLocation(to, state)
      
      // UniApp integration
      isRouterNavigation = true
      // @ts-ignore
      const uniOptions = state || {}
      uni.navigateTo({
        url: to as string,
        ...uniOptions,
        complete: () => {
          isRouterNavigation = false
        },
        fail: (err) => {
            isRouterNavigation = false
            console.error('uni.navigateTo failed', err)
            // Try switchTab if navigateTo fails? 
            // Usually we don't auto switch unless we know it's a tab.
        }
      })
    },

    listen(callback) {
      listeners.push(callback)
      return () => {
        const index = listeners.indexOf(callback)
        if (index > -1) listeners.splice(index, 1)
      }
    },

    destroy() {
      listeners = []
      queue = [START]
      position = 0
    },

    go(delta, shouldTrigger = true) {
      const from = routerHistory.location
      const direction: NavigationDirection =
        delta < 0 ? NavigationDirection.back : NavigationDirection.forward
      position += delta

      if (position < 0 || position >= queue.length) {
        return
      }

      const [to, state] = queue[position]
      
      // Update location and state
      // @ts-ignore
      routerHistory.location = to
      // @ts-ignore
      routerHistory.state = state

      if (shouldTrigger) {
        triggerListeners(to, from, { direction, delta })
      }

      if (delta < 0) {
        isRouterNavigation = true
        // @ts-ignore
        uni.navigateBack({
            delta: -delta,
            complete: () => {
              isRouterNavigation = false
            },
            fail: () => {
              isRouterNavigation = false
            }
        })
      }
    },
              fail: () => { isRouterNavigation = false }
          })
      } else {
          // Forward not supported natively
      }
    },
  }

  Object.defineProperty(routerHistory, 'location', {
    enumerable: true,
    get: () => queue[position][0],
  })

  Object.defineProperty(routerHistory, 'state', {
    enumerable: true,
    get: () => queue[position][1],
  })

  return routerHistory
}
