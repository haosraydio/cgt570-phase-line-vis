import React from "react";
import * as Accordion from "@radix-ui/react-accordion";
import {Button, SectionHeading} from "./ui";

export function Disclosure({title, children, actions, open, onOpenChange, triggerLabel, meta, initialOpen = true, className = "", ...props}) {
  return <Accordion.Root type="single" collapsible defaultValue={initialOpen ? "body" : ""} value={open === undefined ? undefined : open ? "body" : ""} onValueChange={onOpenChange && (value => onOpenChange(value === "body"))} asChild>
    <section className={className} aria-label={triggerLabel || title} {...props}>
      <Accordion.Item value="body">
        <div className="surface-head">
          <Accordion.Header asChild><SectionHeading><Accordion.Trigger asChild><Button aria-label={triggerLabel}>
            <span className="card-title">{title}</span>
            {meta && <span className="disclosure-meta">{meta}</span>}
            <svg className="disclosure-icon" width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
              <path d="m5.5 3.5 4.5 4.5-4.5 4.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
          </Button></Accordion.Trigger></SectionHeading></Accordion.Header>
          {actions}
        </div>
        <Accordion.Content className="ui-reveal"><div className="surface-body">{children}</div></Accordion.Content>
      </Accordion.Item>
    </section>
  </Accordion.Root>;
}

export default function Card({collapsible = true, title, className = "", children, actions, initialOpen, ...props}) {
  const classes = "surface " + className;
  return collapsible
    ? <Disclosure {...{title,actions,initialOpen}} className={classes} {...props}>{children}</Disclosure>
    : <section className={classes} aria-label={title} {...props}>
        {title && <div className="surface-head"><SectionHeading>{title}</SectionHeading>{actions}</div>}
        <div className="surface-body">{children}</div>
      </section>;
}
