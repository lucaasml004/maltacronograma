"use client";
import {CalendarDays, Shield, Swords, Check} from "lucide-react";
export type PermissionSelection = {events: boolean; raids: boolean; orgs: boolean};
const choices = [
  {key: "events", title: "Interação", description: "Eventos e festas", icon: CalendarDays},
  {key: "raids", title: "Assaltos", description: "Cronograma e ranking", icon: Shield},
  {key: "orgs", title: "ORGs", description: "Facções e guerras", icon: Swords},
] as const;
export default function PermissionPicker({
  value,
  onChange,
  disabled = false,
}: {
  value: PermissionSelection;
  onChange: (value: PermissionSelection) => void;
  disabled?: boolean;
}) {
  return (
    <fieldset className="access-picker" disabled={disabled}>
      <legend>Onde pode editar?</legend>
      <div>
        {choices.map(({key, title, description, icon: Icon}) => (
          <label key={key} data-selected={value[key]}>
            <input
              type="checkbox"
              checked={value[key]}
              onChange={(e) => onChange({...value, [key]: e.target.checked})}
            />
            <Icon className="access-area-icon" size={22} aria-hidden="true" />
            <span>
              <strong>{title}</strong>
              <small>{description}</small>
            </span>
            <Check className="access-area-check" size={16} aria-hidden="true" />
          </label>
        ))}
      </div>
    </fieldset>
  );
}
