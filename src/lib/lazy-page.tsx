import { lazy, useState, type ComponentProps, type ComponentType } from "react";

type Loader<T> = () => Promise<{ default: T }>;

const RELOAD_KEY = "mycoo:chunk-reload";

/**
 * Чанк не загрузился — чаще всего вкладка открыта со старой версии, а после деплоя файлы сменились.
 * Перезагружаем страницу; если перезагрузка уже была меньше минуты назад — пробрасываем ошибку.
 */
function recoverFromChunkError(error: unknown): Promise<never> {
  if (typeof window !== "undefined") {
    try {
      // Не чаще раза в минуту, чтобы постоянная ошибка не зациклила перезагрузки.
      const last = Number(sessionStorage.getItem(RELOAD_KEY) || 0);
      if (Date.now() - last > 60_000) {
        sessionStorage.setItem(RELOAD_KEY, String(Date.now()));
        window.location.reload();
        return new Promise<never>(() => undefined);
      }
    } catch { /* Хранилище недоступно — показываем ошибку. */ }
  }
  return Promise.reject(error);
}

export type PreloadableComponent<T extends ComponentType<any>> = ComponentType<ComponentProps<T>> & {
  preload: () => Promise<unknown>;
};

/**
 * React.lazy с возможностью заранее загрузить модуль.
 * Если модуль уже загружен (preload), компонент рендерится сразу, без Suspense-фолбэка:
 * это нужно для гидрации предрендеренных страниц и мгновенных переходов.
 */
export function lazyPage<T extends ComponentType<any>>(loader: Loader<T>): PreloadableComponent<T> {
  let loaded: T | null = null;
  let pending: Promise<{ default: T }> | null = null;
  const load = () => {
    pending ??= loader().then((module) => {
      loaded = module.default;
      return module;
    }, (error) => {
      pending = null;
      throw error;
    });
    return pending;
  };
  // Фоновая предзагрузка (preload) при ошибке страницу не перезагружает — только реальный рендер.
  const Lazy = lazy(() => load().catch(recoverFromChunkError));
  function Page(props: ComponentProps<T>) {
    // Тип выбирается один раз при монтировании, иначе смена Lazy → loaded пересоздала бы поддерево.
    const [Component] = useState(() => (loaded ?? Lazy) as ComponentType<ComponentProps<T>>);
    return <Component {...props} />;
  }
  Page.preload = load;
  return Page;
}

/** Именованный экспорт как lazyPage. */
export function lazyNamed<T extends ComponentType<any>, K extends string>(
  loader: () => Promise<Record<K, T>>,
  name: K,
): PreloadableComponent<T> {
  return lazyPage(() => loader().then((module) => ({ default: module[name] })));
}
