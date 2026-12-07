"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { AdminButton } from "@/components/admin/ui/AdminButton";
import { AdminCard } from "@/components/admin/ui/AdminPageHeader";
import { runClientAction } from "@/lib/admin/client-action";
import { saveProductOptions } from "@/server/actions/admin/products";

type Characteristic = {
  id?: string;
  key: string;
  name: string;
  type: "TEXT" | "NUMBER" | "SELECT" | "SWATCH" | "BOOLEAN";
  unit: string;
  options: string;
  isVariant: boolean;
  isRequired: boolean;
};
type SizeOption = { label: string; isAvailable: boolean; isStandard: boolean; isCustom: boolean };
type Props = {
  productId: string;
  hasSizeOptions: boolean;
  sizeOptions: Array<SizeOption & { id: string; sortOrder: number }>;
  sizeSystem: string | null;
  sizeSystemLabel: string | null;
  sizeUnit: string | null;
  sizeInstructions: string | null;
  sizeGuide: { size: string; equivalent: string; measurement: string }[];
  allowCustomSize: boolean;
  isStandardSize: boolean;
  attributes: Record<string, string>;
  characteristics: Array<{ id: string; key: string; name: string; type: Characteristic["type"]; unit: string | null; options: unknown; isVariant: boolean; isRequired: boolean; sortOrder: number }>;
};

const sizePresets: Record<string, string[]> = {
  RING: ["15", "16", "17", "18", "19", "20", "21", "22"],
  BRACELET: ["15", "16", "17", "18", "19", "20"],
  NECKLACE: ["40", "45", "50", "55", "60"],
};

export function ProductOptionsSection(props: Props) {
  const router = useRouter();
  const [sizesEnabled, setSizesEnabled] = useState(props.hasSizeOptions);
  const [system, setSystem] = useState(props.sizeSystem ?? "CUSTOM");
  const [label, setLabel] = useState(props.sizeSystemLabel ?? "");
  const [unit, setUnit] = useState(props.sizeUnit ?? "");
  const [instructions, setInstructions] = useState(props.sizeInstructions ?? "");
  const [guide, setGuide] = useState(props.sizeGuide);
  const [sizes, setSizes] = useState<SizeOption[]>(props.sizeOptions.map(({ label, isAvailable, isStandard, isCustom }) => ({ label, isAvailable, isStandard, isCustom })));
  const [custom, setCustom] = useState(props.allowCustomSize);
  const [standard, setStandard] = useState(props.isStandardSize);
  const [attributes, setAttributes] = useState(props.attributes);
  const [characteristics, setCharacteristics] = useState<Characteristic[]>(props.characteristics.map((item) => ({ ...item, unit: item.unit ?? "", options: Array.isArray(item.options) ? item.options.join(", ") : "" })));
  const [newSize, setNewSize] = useState("");
  const [message, setMessage] = useState("");
  const [pending, startTransition] = useTransition();

  function addSize(value = newSize) {
    const trimmed = value.trim();
    if (trimmed === "Стандартный размер" || trimmed === "Индивидуальный размер") {
      setMessage("Стандартный и индивидуальный размеры включаются отдельными настройками.");
      return;
    }
    if (!trimmed || sizes.some((item) => item.label === trimmed)) return;
    setSizes((items) => [...items, { label: trimmed, isAvailable: true, isStandard: false, isCustom: false }]);
    setNewSize("");
  }

  function moveSize(index: number, direction: -1 | 1) {
    setSizes((rows) => {
      const nextIndex = index + direction;
      const next = [...rows];
      const item = next[index];
      if (!item || nextIndex < 0 || nextIndex >= next.length) return rows;
      next.splice(index, 1);
      next.splice(nextIndex, 0, item);
      return next;
    });
  }

  function applyPreset() {
    const values = sizePresets[system] ?? [];
    if (!values.length) return;
    setSizes(values.map((size) => ({ label: size, isAvailable: true, isStandard: false, isCustom: false })));
    if (system === "BRACELET" || system === "NECKLACE") setUnit("см");
    if (system === "RING") setUnit("");
  }

  function save() {
    setMessage("");
    const nextSizes = [...sizes];
    if (standard && !nextSizes.some((item) => item.isStandard)) nextSizes.push({ label: "Стандартный размер", isAvailable: true, isStandard: true, isCustom: false });
    if (!standard) nextSizes.splice(0, nextSizes.length, ...nextSizes.filter((item) => !item.isStandard));
    if (custom && !nextSizes.some((item) => item.isCustom)) nextSizes.push({ label: "Индивидуальный размер", isAvailable: true, isStandard: false, isCustom: true });
    if (!custom) nextSizes.splice(0, nextSizes.length, ...nextSizes.filter((item) => !item.isCustom));
    setSizes(nextSizes);
    startTransition(async () => {
      const result = await runClientAction(() => saveProductOptions({
        productId: props.productId,
        hasSizeOptions: sizesEnabled,
        sizeSystem: sizesEnabled ? system : null,
        sizeSystemLabel: sizesEnabled ? label || null : null,
        sizeUnit: sizesEnabled ? unit || null : null,
        sizeInstructions: sizesEnabled ? instructions || null : null,
        sizeGuide: sizesEnabled ? guide : [],
        allowCustomSize: custom,
        isStandardSize: standard,
        sizeOptions: nextSizes.map((item, sortOrder) => ({ ...item, sortOrder })),
        attributes,
        characteristics: characteristics.map((item, sortOrder) => ({ ...item, options: item.options.split(",").map((value) => value.trim()).filter(Boolean), unit: item.unit || null, sortOrder })),
      }));
      if (!result.ok) { setMessage(result.message); return; }
      if (!result.value.success) { setMessage(result.value.message); return; }
      setMessage("Размеры и характеристики сохранены");
      router.refresh();
    });
  }

  return <AdminCard title="Размеры и характеристики"><div className="space-y-6">
    <section className="space-y-4 border-b border-neutral-200 pb-5">
      <div className="flex flex-wrap items-center justify-between gap-3"><div><h3 className="font-medium">Размеры товара</h3><p className="mt-1 text-sm text-neutral-600">Этот список независим от названий и остатков вариантов товара.</p></div><label className="text-sm"><input type="checkbox" checked={sizesEnabled} onChange={(event) => setSizesEnabled(event.target.checked)} className="mr-2"/>Покупатель выбирает размер</label></div>
      {sizesEnabled ? <>
        <div className="grid gap-3 md:grid-cols-3">
          <label className="text-sm">Размерная система<select value={system} onChange={(event) => setSystem(event.target.value)} className="mt-1 h-10 w-full rounded border px-2"><option value="CUSTOM">Своя сетка</option><option value="RING">Кольца</option><option value="BRACELET">Браслеты</option><option value="NECKLACE">Цепочки и колье</option><option value="EARRINGS">Серьги</option></select></label>
          <label className="text-sm">Название системы<input value={label} onChange={(event) => setLabel(event.target.value)} placeholder="Например, международная" className="mt-1 h-10 w-full rounded border px-3"/></label>
          <label className="text-sm">Единица измерения<input value={unit} onChange={(event) => setUnit(event.target.value)} placeholder="Например, см" className="mt-1 h-10 w-full rounded border px-3"/></label>
        </div>
        {sizePresets[system] ? <AdminButton size="sm" onClick={applyPreset}>Загрузить набор для выбранной системы</AdminButton> : null}
        <div className="space-y-2"><p className="text-sm font-medium">Размеры и их порядок</p>{sizes.map((item, index) => <div key={`${item.label}-${index}`} className="grid items-center gap-2 sm:grid-cols-[minmax(0,1fr)_auto_auto_auto_auto]">
          <input aria-label="Значение размера" value={item.label} disabled={item.isStandard || item.isCustom} onChange={(event) => setSizes((rows) => rows.map((row, i) => i === index ? { ...row, label: event.target.value } : row))} className="h-9 rounded border px-3 disabled:bg-neutral-100"/>
          <label className="text-xs"><input type="checkbox" checked={item.isAvailable} onChange={(event) => setSizes((rows) => rows.map((row, i) => i === index ? { ...row, isAvailable: event.target.checked } : row))} className="mr-1"/>Доступен</label>
          <button type="button" aria-label="Переместить вверх" disabled={index === 0} onClick={() => moveSize(index, -1)} className="rounded border px-2 py-1 disabled:opacity-40">↑</button>
          <button type="button" aria-label="Переместить вниз" disabled={index === sizes.length - 1} onClick={() => moveSize(index, 1)} className="rounded border px-2 py-1 disabled:opacity-40">↓</button>
          <button type="button" onClick={() => { if (item.isStandard) setStandard(false); if (item.isCustom) setCustom(false); setSizes((rows) => rows.filter((_, i) => i !== index)); }} className="text-sm text-red-700">Удалить</button>
        </div>)}</div>
        <div className="flex flex-wrap gap-2"><input value={newSize} onChange={(event) => setNewSize(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") { event.preventDefault(); addSize(); } }} placeholder="Новый размер" className="h-9 min-w-40 rounded border px-3"/><AdminButton size="sm" onClick={() => addSize()}>Добавить размер</AdminButton></div>
        <div className="flex flex-wrap gap-5 text-sm"><label><input type="checkbox" checked={standard} onChange={(event) => setStandard(event.target.checked)} className="mr-2"/>Добавить «Стандартный размер»</label><label><input type="checkbox" checked={custom} onChange={(event) => setCustom(event.target.checked)} className="mr-2"/>Разрешить индивидуальный размер</label></div>
        <label className="block text-sm">Инструкция по измерению<textarea value={instructions} onChange={(event) => setInstructions(event.target.value)} className="mt-1 min-h-16 w-full rounded border p-2"/></label>
        <div className="space-y-2"><p className="text-sm font-medium">Таблица соответствия размеров</p>{guide.map((row, index) => <div key={index} className="grid grid-cols-3 gap-2"><input aria-label="Размер" value={row.size} onChange={(event) => setGuide((rows) => rows.map((item, i) => i === index ? { ...item, size: event.target.value } : item))} placeholder="Размер" className="h-9 rounded border px-2"/><input aria-label="Соответствие" value={row.equivalent} onChange={(event) => setGuide((rows) => rows.map((item, i) => i === index ? { ...item, equivalent: event.target.value } : item))} placeholder="Соответствие" className="h-9 rounded border px-2"/><input aria-label="Замер" value={row.measurement} onChange={(event) => setGuide((rows) => rows.map((item, i) => i === index ? { ...item, measurement: event.target.value } : item))} placeholder="Замер" className="h-9 rounded border px-2"/></div>)}<AdminButton size="sm" onClick={() => setGuide((rows) => [...rows, { size: "", equivalent: "", measurement: "" }])}>Добавить строку таблицы</AdminButton></div>
      </> : <p className="text-sm text-neutral-600">Для этого товара выбор размера отключён.</p>}
    </section>
    <section className="space-y-3"><h3 className="font-medium">Собственные характеристики товара</h3>{characteristics.map((item, index) => <div key={item.id ?? index} className="grid gap-2 border-t pt-3 md:grid-cols-4"><input aria-label="Ключ" value={item.key} onChange={(event) => setCharacteristics((rows) => rows.map((row, i) => i === index ? { ...row, key: event.target.value.toLowerCase().replace(/[^a-z0-9_-]/g, "_") } : row))} placeholder="metal_type" className="h-9 rounded border px-2"/><input aria-label="Название" value={item.name} onChange={(event) => setCharacteristics((rows) => rows.map((row, i) => i === index ? { ...row, name: event.target.value } : row))} placeholder="Тип металла" className="h-9 rounded border px-2"/><select value={item.type} onChange={(event) => setCharacteristics((rows) => rows.map((row, i) => i === index ? { ...row, type: event.target.value as Characteristic["type"] } : row))} className="h-9 rounded border px-2"><option value="TEXT">Текст</option><option value="NUMBER">Число</option><option value="SELECT">Список</option><option value="SWATCH">Цвет</option><option value="BOOLEAN">Да / нет</option></select><input aria-label="Единица" value={item.unit} onChange={(event) => setCharacteristics((rows) => rows.map((row, i) => i === index ? { ...row, unit: event.target.value } : row))} placeholder="Ед. изм." className="h-9 rounded border px-2"/><input aria-label="Значения списка" value={item.options} onChange={(event) => setCharacteristics((rows) => rows.map((row, i) => i === index ? { ...row, options: event.target.value } : row))} placeholder="Значения через запятую" className="h-9 rounded border px-2 md:col-span-2"/><label className="text-xs"><input type="checkbox" checked={item.isVariant} onChange={(event) => setCharacteristics((rows) => rows.map((row, i) => i === index ? { ...row, isVariant: event.target.checked } : row))} className="mr-1"/>Характеристика варианта</label><label className="text-xs"><input type="checkbox" checked={item.isRequired} onChange={(event) => setCharacteristics((rows) => rows.map((row, i) => i === index ? { ...row, isRequired: event.target.checked } : row))} className="mr-1"/>Обязательная</label><button type="button" className="text-left text-sm text-red-700" onClick={() => setCharacteristics((rows) => rows.filter((_, i) => i !== index))}>Удалить</button></div>)}<AdminButton size="sm" onClick={() => setCharacteristics((items) => [...items, { key: "", name: "", type: "TEXT", unit: "", options: "", isVariant: false, isRequired: false }])}>Добавить характеристику</AdminButton></section>
    <section className="space-y-2"><h3 className="font-medium">Значения характеристик товара</h3>{characteristics.filter((item) => !item.isVariant).map((item) => <label key={item.id ?? item.key} className="block text-sm">{item.name}<input value={attributes[item.key] ?? ""} onChange={(event) => setAttributes((current) => ({ ...current, [item.key]: event.target.value }))} className="mt-1 h-9 w-full rounded border px-2"/></label>)}</section>
    {message ? <p aria-live="polite" className="text-sm">{message}</p> : null}<AdminButton disabled={pending} onClick={save}>{pending ? "Сохраняем…" : "Сохранить размеры и характеристики"}</AdminButton>
  </div></AdminCard>;
}
