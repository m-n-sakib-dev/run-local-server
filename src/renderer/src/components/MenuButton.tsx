import { MenuIcon } from './icons'

/** Opens the project list on a phone, where the sidebar is hidden. */
export function MenuButton({ onClick }: { onClick: () => void }): React.JSX.Element {
  return (
    <button className="icon-btn hidden shrink-0 phone:inline-flex" title="Projects" onClick={onClick}>
      <MenuIcon />
    </button>
  )
}
