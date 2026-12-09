import React from "react";
import { Tooltip } from "./ui";

export default function SettingRow({ title, htmlFor, hint, children }) {
  const Name = htmlFor ? "label" : "span";
  const name = (
    <Name className="setting-name" htmlFor={htmlFor}>
      {title}
    </Name>
  );
  return (
    <div className="setting-row">
      {hint ? <Tooltip text={hint}>{name}</Tooltip> : name}
      <div className="setting-control">{children}</div>
    </div>
  );
}
