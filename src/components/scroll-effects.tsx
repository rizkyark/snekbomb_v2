"use client";

import { useEffect } from "react";

const SELECTOR = "[data-scroll-reveal]";

export function ScrollEffects() {
  useEffect(() => {
    if (!("IntersectionObserver" in window)) return;

    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add("is-revealed");
        observer.unobserve(entry.target);
      });
    }, { threshold: 0.12, rootMargin: "0px 0px -36px 0px" });
    document.documentElement.classList.add("scroll-effects-ready");

    const observe = (node: ParentNode) => {
      if (node instanceof Element && node.matches(SELECTOR)) observer.observe(node);
      node.querySelectorAll(SELECTOR).forEach((element) => observer.observe(element));
    };

    observe(document);
    const mutations = new MutationObserver((records) => {
      records.forEach((record) => record.addedNodes.forEach((node) => {
        if (node instanceof Element) observe(node);
      }));
    });
    mutations.observe(document.body, { childList: true, subtree: true });

    return () => {
      observer.disconnect();
      mutations.disconnect();
      document.documentElement.classList.remove("scroll-effects-ready");
    };
  }, []);

  return null;
}
