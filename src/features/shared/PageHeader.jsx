import { useDocumentTitle } from '../../hooks/useDocumentTitle';

export function PageHeader({ title, description, actions, documentTitle, children }) {
  useDocumentTitle(documentTitle ?? title);
  return (
    <div className="page-header">
      <div className="page-header__text">
        <h1>{title}</h1>
        {description && <p>{description}</p>}
        {children}
      </div>
      {actions && <div className="page-header__actions">{actions}</div>}
    </div>
  );
}
