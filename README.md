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
