import { deleteImageByUrl } from '../services/storageService.js';

/**
 * Abre el visor modal (Lightbox) con la imagen seleccionada.
 */
export function abrirLightbox(src) {
    const lightbox = document.getElementById('image-lightbox');
    const img = document.getElementById('lightbox-img');
    img.src = src;
    lightbox.style.display = 'flex';
}

/**
 * Cierra el visor modal (Lightbox).
 */
export function cerrarLightbox() {
    document.getElementById('image-lightbox').style.display = 'none';
    document.getElementById('lightbox-img').src = '';
}

/**
 * Inicializa los eventos del Lightbox.
 */
export function initLightbox() {
    const lightbox = document.getElementById('image-lightbox');
    const closeBtn = document.getElementById('lightbox-close');
    const img = document.getElementById('lightbox-img');

    lightbox.addEventListener('click', cerrarLightbox);
    closeBtn.addEventListener('click', cerrarLightbox);
    img.addEventListener('click', (e) => e.stopPropagation());
}

/**
 * Crea un controlador reutilizable para galerías de hasta 10 imágenes.
 */
export function createGalleryController({ boxId, wrapperId, fileInputId, getImages, setImages }) {
    const boxContainer = document.getElementById(boxId);
    const wrapper = document.getElementById(wrapperId);
    const fileInput = document.getElementById(fileInputId);

    function render() {
        const images = getImages();
        if (images.length === 0) {
            boxContainer.classList.remove('has-content');
            wrapper.className = 'gallery-container single-img';
            wrapper.innerHTML =
                '<span style="color:#94a3b8; font-size:12px; text-align:center;">📷 Haz clic para cargar fotos</span>';
            return;
        }

        boxContainer.classList.add('has-content');
        if (images.length === 1) {
            wrapper.className = 'gallery-container single-img';
            wrapper.innerHTML = `
                <div class="image-item-wrapper" style="width:100%; height:100%; display:flex; justify-content:center; align-items:center;">
                    <button type="button" class="btn-delete-single" data-idx="0">✕</button>
                    <img src="${images[0]}" alt="Producto">
                </div>
            `;
        } else {
            wrapper.className = 'gallery-container multi-img';
            wrapper.innerHTML = images
                .map(
                    (imgSrc, idx) => `
                        <div class="image-item-wrapper">
                            <button type="button" class="btn-delete-single" data-idx="${idx}">✕</button>
                            <img src="${imgSrc}" alt="Producto ${idx + 1}">
                        </div>
                    `
                )
                .join('');
        }
    }

    boxContainer.addEventListener('click', (e) => {
        const deleteBtn = e.target.closest('.btn-delete-single');
        if (deleteBtn) {
            e.stopPropagation();
            const idx = Number(deleteBtn.dataset.idx);
            const next = [...getImages()];
            const [removedSrc] = next.splice(idx, 1);
            setImages(next);
            render();
            if (removedSrc) {
                deleteImageByUrl(removedSrc);
            }
            return;
        }
        fileInput.click();
    });

    fileInput.addEventListener('change', (event) => {
        const files = event.target.files;
        if (files) {
            for (let i = 0; i < files.length; i++) {
                if (getImages().length >= 10) break;
                const reader = new FileReader();
                reader.onload = (e) => {
                    if (getImages().length < 10) {
                        setImages([...getImages(), e.target.result]);
                        render();
                    }
                };
                reader.readAsDataURL(files[i]);
            }
        }
        event.target.value = '';
    });

    return { render };
}

