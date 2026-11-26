import { shipmentsToCSV } from '../../services/csv';
import { downloadFile, timestampedName } from '../../services/download';
import { logActivity } from '../../reducers/actions';
import { ACTIVITY_TYPE } from '../../data/constants';

/** Download shipments as CSV and record the export in the activity log. */
export function exportShipmentsCsv({ shipments, carriers, dispatch, scope = 'all shipments' }) {
  downloadFile(shipmentsToCSV(shipments, carriers), timestampedName('opsgrid-shipments'));
  dispatch(
    logActivity({
      type: ACTIVITY_TYPE.DATA_EXPORTED,
      entityType: 'system',
      description: `Exported ${shipments.length} shipment${shipments.length === 1 ? '' : 's'} to CSV (${scope})`,
    }),
  );
}
