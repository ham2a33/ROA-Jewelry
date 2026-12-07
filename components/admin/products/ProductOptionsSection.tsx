"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { AdminCard } from "@/components/admin/ui/AdminPageHeader";
import { AdminButton } from "@/components/admin/ui/AdminButton";
import { runClientAction } from "@/lib/admin/client-action";
import { saveProductOptions } from "@/server/actions/admin/products";

type Characteristic = { id?: string; key: string; name: string; type: "TEXT" | "NUMBER" | "SELECT" | "SWATCH" | "BOOLEAN"; unit: string; options: string; isVariant: boolean; isRequired: boolean };
type Props = { productId: string; sizeSystem: string | null; sizeSystemLabel: string | null; sizeUnit: string | null; sizeInstructions: string | null; sizeGuide: { size: string; equivalent: string; measurement: string }[]; allowCustomSize: boolean; isStandardSize: boolean; attributes: Record<string, string>; characteristics: Array<{ id: string; key: string; name: string; type: Characteristic["type"]; unit: string | null; options: unknown; isVariant: boolean; isRequired: boolean; sortOrder: number }> };

export function ProductOptionsSection(props: Props) {
  const router = useRouter();
  const [system, setSystem] = useState(props.sizeSystem ?? "CUSTOM");
  const [label, setLabel] = useState(props.sizeSystemLabel ?? "");
  const [unit, setUnit] = useState(props.sizeUnit ?? "");
  const [instructions, setInstructions] = useState(props.sizeInstructions ?? "");
  const [guide, setGuide] = useState(props.sizeGuide);
  const [custom, setCustom] = useState(props.allowCustomSize);
  const [standard, setStandard] = useState(props.isStandardSize);
  const [attributes, setAttributes] = useState(props.attributes);
  const [characteristics, setCharacteristics] = useState<Characteristic[]>(props.characteristics.map((item) => ({ ...item, unit: item.unit ?? "", options: Array.isArray(item.options) ? item.options.join(", ") : "" })));
  const [message, setMessage] = useState("");
  const [pending, startTransition] = useTransition();
  const add = () => setCharacteristics((items) => [...items, { key: "", name: "", type: "TEXT", unit: "", options: "", isVariant: false, isRequired: false }]);
  function save() {
    setMessage("");
    startTransition(async () => {
      const result = await runClientAction(() => saveProductOptions({ productId: props.productId, sizeSystem: system || null, sizeSystemLabel: label || null, sizeUnit: unit || null, sizeInstructions: instructions || null, sizeGuide: guide, allowCustomSize: custom, isStandardSize: standard, attributes, characteristics: characteristics.map((item, sortOrder) => ({ ...item, options: item.options.split(",").map((value) => value.trim()).filter(Boolean), unit: item.unit || null, sortOrder })) }));
      if (!result.ok) { setMessage(result.message); return; }
      if (!result.value.success) { setMessage(result.value.message); return; }
      setMessage("Характеристики сохранены"); router.refresh();
    });
  }
  return <AdminCard title="Размеры и характеристики">
    <div className="space-y-5">
      <div className="grid gap-3 md:grid-cols-3">
        <label className="text-sm">Система размеров<select value={system} onChange={(e) => setSystem(e.target.value)} className="mt-1 h-10 w-full rounded border px-2"><option value="CUSTOM">Своя</option><option value="RING">Кольца</option><option value="BRACELET">Браслеты</option><option value="NECKLACE">Цепочки и колье</option><option value="EARRINGS">Серьги</option></select></label>
        <label className="text-sm">Название системы<input value={label} onChange={(e) => setLabel(e.target.value)} placeholder="Например, международная" className="mt-1 h-10 w-full rounded border px-3" /></label>
        <label className="text-sm">Единица размера<input value={unit} onChange={(e) => setUnit(e.target.value)} placeholder="см, мм" className="mt-1 h-10 w-full rounded border px-3" /></label>
      </div>
      <label className="block text-sm">Инструкция по измерению<textarea value={instructions} onChange={(e) => setInstructions(e.target.value)} className="mt-1 min-h-16 w-full rounded border p-2" /></label>
      <div className="space-y-2"><p className="text-sm font-medium">Таблица соответствия размеров</p>{guide.map((row, index) => <div key={index} className="grid grid-cols-3 gap-2"><input aria-label="Размер" value={row.size} onChange={(e) => setGuide((rows) => rows.map((item, i) => i === index ? { ...item, size: e.target.value } : item))} placeholder="Размер" className="h-9 rounded border px-2"/><input aria-label="Соответствие" value={row.equivalent} onChange={(e) => setGuide((rows) => rows.map((item, i) => i === index ? { ...item, equivalent: e.target.value } : item))} placeholder="Соответствие" className="h-9 rounded border px-2"/><input aria-label="Замер" value={row.measurement} onChange={(e) => setGuide((rows) => rows.map((item, i) => i === index ? { ...item, measurement: e.target.value } : item))} placeholder="Замер" className="h-9 rounded border px-2"/></div>)}<AdminButton size="sm" onClick={() => setGuide((rows) => [...rows, { size: "", equivalent: "", measurement: "" }])}>Добавить строку</AdminButton></div>
      <div className="flex flex-wrap gap-5 text-sm"><label><input type="checkbox" checked={standard} onChange={(e) => setStandard(e.target.checked)} className="mr-2"/>Стандартный размер</label><label><input type="checkbox" checked={custom} onChange={(e) => setCustom(e.target.checked)} className="mr-2"/>Разрешить индивидуальный размер</label></div>
      <section className="space-y-3"><h3 className="font-medium">Собственные характеристики товара</h3>{characteristics.map((item, index) => <div key={item.id ?? index} className="grid gap-2 border-t pt-3 md:grid-cols-4"><input aria-label="Ключ" value={item.key} onChange={(e) => setCharacteristics((rows) => rows.map((row, i) => i === index ? { ...row, key: e.target.value.toLowerCase().replace(/[^a-z0-9_-]/g, "_") } : row))} placeholder="metal_type" className="h-9 rounded border px-2"/><input aria-label="Название" value={item.name} onChange={(e) => setCharacteristics((rows) => rows.map((row, i) => i === index ? { ...row, name: e.target.value } : row))} placeholder="Тип металла" className="h-9 rounded border px-2"/><select value={item.type} onChange={(e) => setCharacteristics((rows) => rows.map((row, i) => i === index ? { ...row, type: e.target.value as Characteristic["type"] } : row))} className="h-9 rounded border px-2"><option value="TEXT">Текст</option><option value="NUMBER">Число</option><option value="SELECT">Список</option><option value="SWATCH">Цвет</option><option value="BOOLEAN">Да / нет</option></select><input aria-label="Единица" value={item.unit} onChange={(e) => setCharacteristics((rows) => rows.map((row, i) => i === index ? { ...row, unit: e.target.value } : row))} placeholder="Ед. изм." className="h-9 rounded border px-2"/><input aria-label="Значения списка" value={item.options} onChange={(e) => setCharacteristics((rows) => rows.map((row, i) => i === index ? { ...row, options: e.target.value } : row))} placeholder="Значения через запятую" className="h-9 rounded border px-2 md:col-span-2"/><label className="text-xs"><input type="checkbox" checked={item.isVariant} onChange={(e) => setCharacteristics((rows) => rows.map((row, i) => i === index ? { ...row, isVariant: e.target.checked } : row))} className="mr-1"/>Вариант товара</label><label className="text-xs"><input type="checkbox" checked={item.isRequired} onChange={(e) => setCharacteristics((rows) => rows.map((row, i) => i === index ? { ...row, isRequired: e.target.checked } : row))} className="mr-1"/>Обязательная</label><button type="button" className="text-left text-sm text-red-700" onClick={() => setCharacteristics((rows) => rows.filter((_, i) => i !== index))}>Удалить</button></div>)}<AdminButton size="sm" onClick={add}>Добавить характеристику</AdminButton></section>
      <section className="space-y-2"><h3 className="font-medium">Значения характеристик товара</h3>{characteristics.filter((item) => !item.isVariant).map((item) => <label key={item.id ?? item.key} className="block text-sm">{item.name}<input value={attributes[item.key] ?? ""} onChange={(e) => setAttributes((current) => ({ ...current, [item.key]: e.target.value }))} className="mt-1 h-9 w-full rounded border px-2" /></label>)}</section>
      {message ? <p aria-live="polite" className="text-sm">{message}</p> : null}<AdminButton disabled={pending} onClick={save}>{pending ? "Сохраняем…" : "Сохранить размеры и характеристики"}</AdminButton>
    </div>
  </AdminCard>;
}
