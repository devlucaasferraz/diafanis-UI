import type { ReactNode } from "react";
import type { IconType } from "react-icons";
import "./page-header.css";

interface PageHeaderProps {
  title: string;
  icon: IconType;
  titleId?: string;
  description?: ReactNode;
  actions?: ReactNode;
}

export function PageHeader({
  title,
  icon: Icon,
  titleId,
  description,
  actions,
}: PageHeaderProps) {
  return (
    <header className="feature-page-header">
      <div className="feature-page-heading">
        <div className="feature-page-title">
          <Icon size={24} aria-hidden="true" />
          <h1 id={titleId}>{title}</h1>
        </div>
        {description && (
          <p className="feature-page-description">{description}</p>
        )}
      </div>
      {actions && <div className="feature-page-actions">{actions}</div>}
    </header>
  );
}
