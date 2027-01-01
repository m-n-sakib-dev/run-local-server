import { useEffect, useState } from 'react'
import { ConnectionBanner } from './components/ConnectionBanner'
import { MenuButton } from './components/MenuButton'
import { ProjectDetail } from './components/ProjectDetail'
import { ProjectFormModal } from './components/ProjectFormModal'
import { Sidebar } from './components/Sidebar'
import { Logo, PlusIcon } from './components/icons'
import { AppStateProvider, useAppState } from './context/AppStateContext'
import { ThemeProvider } from './context/ThemeContext'

export default function App(): React.JSX.Element {
  return (
    <ThemeProvider>
      <AppStateProvider>
        <Shell />
      </AppStateProvider>
    </ThemeProvider>
  )
}

function Shell(): React.JSX.Element {
  const { projects, loaded } = useAppState()
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [addingProject, setAddingProject] = useState(false)
  // Phone only: the sidebar is a drawer there.
  const [menuOpen, setMenuOpen] = useState(false)

  // Keep a valid project selected as they're added or deleted.
  useEffect(() => {
    if (projects.length === 0) {
      if (selectedId !== null) setSelectedId(null)
    } else if (!projects.some((p) => p.id === selectedId)) {
      setSelectedId(projects[0].id)
    }
  }, [projects, selectedId])

  const selected = projects.find((p) => p.id === selectedId) ?? null

  return (
    <div className="flex h-full bg-surface text-fg">
      <Sidebar
        selectedId={selectedId}
        onSelect={(id) => {
          setSelectedId(id)
          setMenuOpen(false)
        }}
        open={menuOpen}
        onClose={() => setMenuOpen(false)}
        onAddProject={() => setAddingProject(true)}
      />

      {selected ? (
        <ProjectDetail key={selected.id} project={selected} onOpenMenu={() => setMenuOpen(true)} />
      ) : (
        <Welcome
          loaded={loaded}
          onAdd={() => setAddingProject(true)}
          onOpenMenu={() => setMenuOpen(true)}
        />
      )}

      {addingProject && <ProjectFormModal onClose={() => setAddingProject(false)} />}
      <ConnectionBanner />
    </div>
  )
}

function Welcome({
  loaded,
  onAdd,
  onOpenMenu
}: {
  loaded: boolean
  onAdd: () => void
  onOpenMenu: () => void
}): React.JSX.Element {
  return (
    <section className="flex flex-1 flex-col">
      <div className="drag h-11 shrink-0 web:px-2 web:pt-2">
        <MenuButton onClick={onOpenMenu} />
      </div>
      <div className="flex flex-1 flex-col items-center justify-center gap-4 px-8 text-center">
        <Logo className="h-14 w-14" />
        <div>
          <h1 className="text-[15px] font-semibold">
            {loaded ? 'No projects yet' : 'Loading…'}
          </h1>
          <p className="mt-1 max-w-sm text-muted">
            Add a project for each codebase, then save the commands you normally type in a
            terminal. Start them from here instead.
          </p>
        </div>
        {loaded && (
          <button className="btn-primary no-drag" onClick={onAdd}>
            <PlusIcon className="h-3.5 w-3.5" />
            New project
          </button>
        )}
      </div>
    </section>
  )
}
