import React, { useLayoutEffect, useRef } from "react";
import { createPortal } from "react-dom";
import * as Tip from "@radix-ui/react-tooltip";
import * as SelectMenu from "@radix-ui/react-select";
import * as Tabs from "@radix-ui/react-tabs";

export function Button({className = "", ...props}) {
  return <button type="button" className={"ui-button " + className} {...props} />;
}
export function IconButton({className = "", ...props}) {
  return <Button className={"ui-icon " + className} {...props} />;
}
export function Chip({className = "", ...props}) {
  return <span className={"ui-chip " + className} {...props} />;
}
export function Legend({className = "", ...props}) {
  return <div className={"ui-legend " + className} {...props} />;
}
export function SectionHeading({as: Tag = "h2", ...props}) {
  return <Tag {...props} />;
}
export function Checkbox(props) { return <input type="checkbox" {...props} />; }
export function Slider(props) { return <input type="range" {...props} />; }
export function SegmentedControl({label, className = "", value, options, onChange}) {
  return <div className={"ui-segmented " + className} role="group" aria-label={label}>
    {options.map(o => <Button key={o.value} aria-pressed={value === o.value}
      disabled={o.disabled} title={o.title} onClick={() => onChange(o.value)}>{o.label}</Button>)}
  </div>;
}
export function Tooltip({text, children}) {
  return <Tip.Root><Tip.Trigger asChild>{children}</Tip.Trigger>
    <Tip.Portal><Tip.Content className="ui-tooltip" sideOffset={4} collisionPadding={16}>{text}</Tip.Content></Tip.Portal>
  </Tip.Root>;
}
export const TooltipProvider = Tip.Provider;

// The customizable HTML picker keeps its form semantics and renders our option surface.
// Browsers without base-select get the same presentation through Radix.
const customizable = CSS.supports("appearance", "base-select") && CSS.supports("selector(::picker(select))");
const emptyValue = "__phase_empty__";
function menuOptions(children) {
  return React.Children.map(children, el => {
    if (!React.isValidElement(el)) return null;
    if (el.type === "optgroup") return <SelectMenu.Group><SelectMenu.Label>{el.props.label}</SelectMenu.Label>{menuOptions(el.props.children)}</SelectMenu.Group>;
    const value = String(el.props.value ?? el.props.children);
    return <SelectMenu.Item value={value || emptyValue} disabled={el.props.disabled} className="ui-option">
      <SelectMenu.ItemText>{el.props.children}</SelectMenu.ItemText></SelectMenu.Item>;
  });
}
export function Select({children, className = "", ...props}) {
  if (customizable) return <select className={"ui-select " + className} {...props}>{children}</select>;
  const {value, onChange, disabled, name, ...trigger} = props;
  return <SelectMenu.Root value={String(value ?? "") || emptyValue} disabled={disabled} name={name}
    onValueChange={next => onChange?.({target:{value:next === emptyValue ? "" : next}})}>
    <SelectMenu.Trigger className={"ui-select " + className} {...trigger}><SelectMenu.Value/><SelectMenu.Icon>⌄</SelectMenu.Icon></SelectMenu.Trigger>
    <SelectMenu.Content className="ui-options" position="popper" sideOffset={4} collisionPadding={16}>
      <SelectMenu.Viewport>{menuOptions(children)}</SelectMenu.Viewport>
    </SelectMenu.Content>
  </SelectMenu.Root>;
}
export function TabViews({value, onChange, label, className = "", items}) {
  return <Tabs.Root className={"ui-tabs " + className} value={value} onValueChange={onChange}>
    <Tabs.List className="ui-tablist" aria-label={label}>{items.map(t =>
      <Tabs.Trigger key={t.id} value={t.id} asChild><Button>{t.label}</Button></Tabs.Trigger>)}</Tabs.List>
    {items.map(t => <Tabs.Content key={t.id} className="ui-tabpanel" value={t.id}>{t.content}</Tabs.Content>)}
  </Tabs.Root>;
}

// Native top-layer dialogs provide focus containment, Escape and return focus.
// The tutorial remains modeless so its anchored controls and Matches stay reachable.
export function Dialog({children, className = "", kind = "modal", onDismiss, ...props}) {
  const ref = useRef(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (kind === "guide") el.showPopover();
    else if (kind === "drawer") el.show();
    else el.showModal();
    return () => { if (kind === "guide") el.hidePopover(); else el.close(); };
  }, [kind]);
  const classes = "ui-dialog " + className;
  return createPortal(kind === "guide"
    ? <div ref={ref} role="dialog" popover="manual" className={classes} {...props}>{children}</div>
    : <dialog ref={ref} className={classes} {...props} onCancel={e => {e.preventDefault(); onDismiss?.();}}>{children}</dialog>, document.body);
}
