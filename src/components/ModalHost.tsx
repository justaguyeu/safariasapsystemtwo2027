"use client";
import { useApp, useOpeners } from "@/context/AppContext";
import { Modal } from "./ui";
import ItineraryEditor from "./modals/ItineraryEditor";
import DestinationModal from "./modals/DestinationModal";
import AccommodationModal from "./modals/AccommodationModal";
import ExportModal from "./modals/ExportModal";
import InvoiceModal from "./modals/InvoiceModal";
import CostModal from "./modals/CostModal";
import { ChangePasswordModal, NewUserModal, ResetUserModal } from "./modals/UserModals";
import SearchPalette from "./modals/SearchPalette";

export default function ModalHost() {
  const { ui, confirmState } = useApp();
  const o = useOpeners();
  return (
    <>
      {ui.itin && <ItineraryEditor id={ui.itin.id} onClose={() => o.close("itin")} />}
      {ui.dest && <DestinationModal id={ui.dest.id} onClose={() => o.close("dest")} />}
      {ui.accom && <AccommodationModal id={ui.accom.id} onCreated={ui.accom.onCreated} onClose={() => o.close("accom")} />}
      {ui.exportFor && <ExportModal itin={ui.exportFor.itin} format={ui.exportFor.format} onClose={() => o.close("exportFor")} />}
      {ui.invoice && <InvoiceModal id={ui.invoice.id} onClose={() => o.close("invoice")} />}
      {ui.cost && <CostModal id={ui.cost.id} print={!!ui.cost.print} onClose={() => o.close("cost")} />}
      {ui.changePw && <ChangePasswordModal onClose={() => o.close("changePw")} />}
      {ui.newUser && <NewUserModal onClose={() => o.close("newUser")} />}
      {ui.resetUser && <ResetUserModal id={ui.resetUser} onClose={() => o.close("resetUser")} />}
      {ui.search && <SearchPalette onClose={() => o.close("search")} />}
      {confirmState && (
        <Modal title={confirmState.title} width={440} onClose={() => confirmState.resolve(false)}
          footer={<>
            <button className="btn btn-ghost" onClick={() => confirmState.resolve(false)}>Cancel</button>
            <button className="btn btn-dark" autoFocus onClick={() => confirmState.resolve(true)}>{confirmState.okLabel || "Confirm"}</button>
          </>}>
          <p style={{ margin: 0, lineHeight: 1.6 }}>{confirmState.message}</p>
        </Modal>
      )}
    </>
  );
}
