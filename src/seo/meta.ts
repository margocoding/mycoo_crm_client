import { useEffect } from "react";
import { PHONE_LABEL, SITE_URL, SUPPORT_EMAIL } from "@/lib/constants/contacts";

export { SITE_URL };

export const SITE_NAME = "MyCOO";
export const OG_IMAGE = "/og-image.jpg";

export interface PageMeta {
  title: string;
  description: string;
  /** Не индексировать страницу. */
  noindex?: boolean;
  /** Приоритет и частота обновления для sitemap.xml. */
  sitemap?: { priority: number; changefreq: "weekly" | "monthly" | "yearly" };
}

const LEGAL_DESCRIPTION = "Документ сервиса MyCOO — цифрового операционного директора на базе искусственного интеллекта.";

/** Публичные страницы, которые индексируются и предрендерятся при сборке. */
export const PUBLIC_PAGES: Record<string, PageMeta> = {
  "/": {
    title: "MyCOO — цифровой операционный директор на базе ИИ для бизнеса",
    description:
      "MyCOO — цифровой операционный директор на базе ИИ: контроль задач и процессов, видеовстречи с протоколами, фиксация договорённостей и управленческие решения для бизнеса.",
    sitemap: { priority: 1, changefreq: "weekly" },
  },
  "/partner": {
    title: "Партнёрская программа MyCOO — вознаграждение за рекомендации",
    description:
      "Рекомендуйте MyCOO компаниям и получайте вознаграждение с оплат их подписки. Клиенты, начисления и выплаты — в личном кабинете партнёра.",
    sitemap: { priority: 0.6, changefreq: "monthly" },
  },
  "/legal/offer": {
    title: "Публичная оферта — MyCOO",
    description: `Публичная оферта на использование MyCOO. ${LEGAL_DESCRIPTION}`,
    sitemap: { priority: 0.3, changefreq: "yearly" },
  },
  "/legal/privacy": {
    title: "Политика конфиденциальности — MyCOO",
    description: `Как MyCOO обрабатывает и защищает персональные данные, файлы cookie и данные компаний. ${LEGAL_DESCRIPTION}`,
    sitemap: { priority: 0.3, changefreq: "yearly" },
  },
  "/legal/personal-data": {
    title: "Согласие на обработку персональных данных — MyCOO",
    description: `Согласие на обработку персональных данных пользователей MyCOO. ${LEGAL_DESCRIPTION}`,
    sitemap: { priority: 0.2, changefreq: "yearly" },
  },
  "/legal/marketing": {
    title: "Согласие на рекламную рассылку — MyCOO",
    description: `Согласие на получение новостей и рекламных предложений MyCOO. ${LEGAL_DESCRIPTION}`,
    sitemap: { priority: 0.2, changefreq: "yearly" },
  },
};

/** Закрытые и служебные страницы приложения (кабинет, приглашения, встречи). */
export const PRIVATE_PAGE: PageMeta = {
  title: "MyCOO — цифровой операционный директор",
  description: PUBLIC_PAGES["/"].description,
  noindex: true,
};

export function absoluteUrl(path: string) {
  return new URL(path, SITE_URL).toString();
}

/** Структурированные данные schema.org для главной страницы. */
export function homeStructuredData(faq: Array<{ q: string; a: string }>) {
  const organization = {
    "@type": "Organization",
    "@id": `${SITE_URL}/#organization`,
    name: SITE_NAME,
    url: `${SITE_URL}/`,
    logo: absoluteUrl("/logo.png"),
    email: SUPPORT_EMAIL,
    contactPoint: {
      "@type": "ContactPoint",
      telephone: PHONE_LABEL.replace(/[^\d+]/g, ""),
      email: SUPPORT_EMAIL,
      contactType: "customer support",
      availableLanguage: "Russian",
    },
  };
  return {
    "@context": "https://schema.org",
    "@graph": [
      organization,
      {
        "@type": "WebSite",
        "@id": `${SITE_URL}/#website`,
        url: `${SITE_URL}/`,
        name: SITE_NAME,
        alternateName: "MyCOO — цифровой операционный директор",
        inLanguage: "ru-RU",
        publisher: { "@id": `${SITE_URL}/#organization` },
      },
      {
        "@type": "SoftwareApplication",
        name: SITE_NAME,
        url: `${SITE_URL}/`,
        applicationCategory: "BusinessApplication",
        operatingSystem: "Web",
        inLanguage: "ru-RU",
        image: absoluteUrl(OG_IMAGE),
        description: PUBLIC_PAGES["/"].description,
        publisher: { "@id": `${SITE_URL}/#organization` },
      },
      {
        "@type": "FAQPage",
        mainEntity: faq.map((item) => ({
          "@type": "Question",
          name: item.q,
          acceptedAnswer: { "@type": "Answer", text: item.a },
        })),
      },
    ],
  };
}

/** Заголовок вкладки при переходах внутри приложения (в HTML он уже проставлен при сборке). */
export function useDocumentTitle(path: string) {
  useEffect(() => {
    const meta = PUBLIC_PAGES[path];
    if (meta) document.title = meta.title;
  }, [path]);
}
