import { Loader2, Trash2, Upload } from "lucide-react";
import { useRef, useState, type ChangeEvent } from "react";
import { useToast } from "../hooks/useToast";
import { customersApi } from "../services/api";
import type { CustomerImage } from "../types";
import { MAX_IMAGE_SIZE_MB } from "../utils/constants";
import { getErrorMessage } from "../utils/errors";
import Modal from "./Modal";

interface CustomerImagesSectionProps {
  customerId: number;
  images: CustomerImage[];
  maxImages: number;
  isAdmin: boolean;
  onChanged: () => void | Promise<void>;
}

/** Image gallery + uploader (max 5 images per customer, auto-optimized to 1 MB server-side). */
export default function CustomerImagesSection({ customerId, images, maxImages, isAdmin, onChanged }: CustomerImagesSectionProps) {
  const { notify } = useToast();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [uploading, setUploading] = useState(false);
  const [deleting, setDeleting] = useState<CustomerImage | null>(null);
  const [deletingBusy, setDeletingBusy] = useState(false);
  const [preview, setPreview] = useState<CustomerImage | null>(null);

  const remaining = Math.max(0, maxImages - images.length);

  const handleFiles = async (e: ChangeEvent<HTMLInputElement>) => {
    const selected = Array.from(e.target.files ?? []);
    e.target.value = "";
    if (!selected.length) return;

    if (selected.length > remaining) {
      notify("error", `You can upload ${remaining} more image${remaining === 1 ? "" : "s"} (max ${maxImages}).`);
      return;
    }

    setUploading(true);
    try {
      await customersApi.uploadImages(customerId, selected);
      notify("success", `${selected.length} image${selected.length === 1 ? "" : "s"} uploaded.`);
      await onChanged();
    } catch (err) {
      notify("error", getErrorMessage(err));
    } finally {
      setUploading(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleting) return;
    setDeletingBusy(true);
    try {
      await customersApi.deleteImage(customerId, deleting.id);
      notify("success", "Image deleted.");
      setDeleting(null);
      await onChanged();
    } catch (err) {
      notify("error", getErrorMessage(err));
    } finally {
      setDeletingBusy(false);
    }
  };

  return (
    <section className="card mb-6 p-5 sm:p-6" aria-label="Business cards/Factory sites">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">Business cards / Factory sites Images</h2>
          <p className="font-mono text-xs text-navy-500">
            {images.length} {images.length === 1 ? "image" : "images"} (max {maxImages}, auto-optimized to {MAX_IMAGE_SIZE_MB} MB)
          </p>
        </div>
        <div>
          <input
            ref={inputRef}
            type="file"
            accept="image/*"
            multiple
            className="hidden"
            onChange={handleFiles}
            aria-label="Upload customer images"
          />
          <button
            type="button"
            className="btn-secondary"
            disabled={remaining === 0 || uploading}
            onClick={() => inputRef.current?.click()}
            title={remaining === 0 ? `Maximum of ${maxImages} images reached` : "Upload images"}
          >
            {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
            Upload Images
          </button>
        </div>
      </div>

      {images.length === 0 ? (
        <p className="rounded-lg border border-dashed border-line p-6 text-center text-sm text-navy-500">
          No images uploaded yet.
        </p>
      ) : (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
          {images.map((img) => (
            <div key={img.id} className="group relative overflow-hidden rounded-lg border border-line bg-surface">
              <button
                type="button"
                className="block aspect-square w-full overflow-hidden"
                onClick={() => setPreview(img)}
                aria-label="Preview image"
              >
                <img src={img.url} alt="Customer" className="h-full w-full object-cover transition-transform group-hover:scale-105" />
              </button>
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => setDeleting(img)}
                  aria-label="Delete image"
                  className="absolute right-2 top-2 rounded-md bg-white/90 p-1.5 text-red-600 shadow hover:bg-red-50"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      <Modal open={preview !== null} onClose={() => setPreview(null)} title="Image preview" wide>
        {preview && (
          <div className="space-y-3">
            <img src={preview.url} alt="Customer full preview" className="mx-auto max-h-[70vh] rounded-lg object-contain" />
            {preview.uploaded_by_name && (
              <p className="text-center text-xs text-navy-500">Uploaded by {preview.uploaded_by_name}</p>
            )}
          </div>
        )}
      </Modal>

      <Modal open={deleting !== null} onClose={() => setDeleting(null)} title="Delete image?">
        <p className="text-sm text-navy-700">This image will be permanently deleted. This cannot be undone.</p>
        <div className="mt-5 flex justify-end gap-3">
          <button className="btn-secondary" onClick={() => setDeleting(null)} disabled={deletingBusy}>Cancel</button>
          <button className="btn-danger" onClick={confirmDelete} disabled={deletingBusy}>Delete image</button>
        </div>
      </Modal>
    </section>
  );
}
