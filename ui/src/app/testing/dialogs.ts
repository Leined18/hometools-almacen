/** jsdom no sabe abrir ni cerrar `<dialog>`: basta con que diga si está abierto y avise al cerrarse. */
export function stubDialogs(): void {
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function () {
    this.open = false;
    this.dispatchEvent(new Event('close'));
  };
}
