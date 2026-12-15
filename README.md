# What is it

A QR label inventory for storage boxes. Built with React, Vite, TypeScript, and Tailwind CSS.

- Run `npm ci` and `npm run dev` to start locally.
- Run `npm run build` for the production build.
- Boxes are stored in this browser. Printed QR labels open the same box in this browser. Export and import a backup to use the inventory on another device.

## QR label workflow

Create a box and download or print its QR label. The link contains the stable box serial, so editing the inventory never requires reprinting. An unrecognized serial can be assigned to a new box from the scan screen. You can scan with the camera, upload a QR image, or enter a serial or link.

The app uses browser storage. Moving to another device requires exporting and importing a backup. Imports merge by serial and replace the details for matching serials.

## GitHub Pages

Under **Settings → Pages**, choose **GitHub Actions** as the source. The deployment workflow builds on pushes to `main` and can also be run manually from **Actions**.

## Box catalog

Open a box from the inventory or its QR label. Switch between grid and list, search its contents, and add items with photos, quantities, units, and notes. Equipment, documents, and consumables have optional fields specific to their type. Use the tag icon in the header to add or rename a category. Removing a custom category moves its boxes to Other.

This version stores the catalog and compressed item photos in IndexedDB. The first load reads older browser inventories, and the next save writes the catalog format. Older JSON backups can still be imported. New backups include photos and custom categories. To open the same labels on another device with current data, export and import an updated backup there.

## Workspace navigation and item operations

The desktop sidebar and mobile tabs provide box and all-item catalogs. Search across item names, descriptions, notes, model/serial details, boxes, and locations. Both catalogs support grid/list views, category and location filters, and sorting.

Items can be duplicated or moved in one save to a destination box. Quick add creates multiple entries from one name per line. A notification offers one-step undo for saved changes, including deletions and imports. Imports show a preview and matching-box count before confirmation. Draft item and box forms ask before discarding edits.

New installations start with an empty inventory. Existing inventories, photos, and QR serials continue to load. Saves detect conflicting writes from another browser tab and ask for a reload. Data remains device-local. Account login, shared ownership, and automatic cross-device synchronization require a backend and are outside this version.
