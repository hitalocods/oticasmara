"use client";

import { useEffect } from "react";

/**
 * Copia o texto de cada cabeçalho (th) para o atributo data-label das células,
 * para que as tabelas "resp-table" mostrem o nome do campo quando viram cartões no celular.
 */
function labelTables() {
  document.querySelectorAll<HTMLTableElement>("table.resp-table").forEach((table) => {
    const headers = Array.from(table.querySelectorAll("thead th")).map((th) =>
      (th.textContent || "").trim()
    );
    table.querySelectorAll("tbody tr").forEach((row) => {
      Array.from(row.children).forEach((cell, idx) => {
        const raw = headers[idx] ?? "";
        const label = /^a[cç][aã]o|^a[cç][oõ]es$/i.test(raw) ? "" : raw;
        if (cell.getAttribute("data-label") !== label) {
          cell.setAttribute("data-label", label);
        }
      });
    });
  });
}

export function TableLabeler() {
  useEffect(() => {
    let frame = 0;
    const schedule = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(labelTables);
    };

    labelTables();
    const observer = new MutationObserver(schedule);
    observer.observe(document.body, { childList: true, subtree: true });

    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, []);

  return null;
}
