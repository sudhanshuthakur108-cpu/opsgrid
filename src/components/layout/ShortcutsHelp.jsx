import { Modal, ModalBody } from '../ui/Modal';
import { SHORTCUTS } from '../../app/navigation';
import { useOpsDispatch, useUI } from '../../context/hooks';
import { setShortcutsHelp } from '../../reducers/actions';

const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform ?? '');

export function ShortcutsHelp() {
  const { shortcutsHelpOpen } = useUI();
  const dispatch = useOpsDispatch();
  return (
    <Modal open={shortcutsHelpOpen} onClose={() => dispatch(setShortcutsHelp(false))} title="Keyboard shortcuts" description="Shortcuts are disabled while typing in a field.">
      <ModalBody>
        <ul className="list-plain stack" style={{ gap: 8 }}>
          {SHORTCUTS.map((s) => (
            <li key={s.description} className="row row--between">
              <span>{s.description}</span>
              <span className="row" style={{ gap: 4 }}>
                {(isMac && s.mac ? s.mac : s.keys).map((k, i) => (
                  <kbd key={`${k}-${i}`}>{k}</kbd>
                ))}
              </span>
            </li>
          ))}
        </ul>
      </ModalBody>
    </Modal>
  );
}
