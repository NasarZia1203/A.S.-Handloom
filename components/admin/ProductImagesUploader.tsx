'use client'
/* eslint-disable @next/next/no-img-element */

import React, { useRef, useState, type ChangeEvent } from 'react'
import ImageCropperModal from './ImageCropperModal'

interface ProductImagesUploaderProps {
  images: string[]
  onChange: (images: string[]) => void
  maxImages?: number
}

export default function ProductImagesUploader({
  images,
  onChange,
  maxImages = 5,
}: ProductImagesUploaderProps) {
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [isUploading, setIsUploading] = useState(false)
  const [isDragging, setIsDragging] = useState(false)
  const [uploadError, setUploadError] = useState<string | null>(null)
  const [cropIndex, setCropIndex] = useState<number | null>(null)

  const getImageEtag = async (url: string): Promise<string | null> => {
    try {
      const res = await fetch(url, { method: 'HEAD' })
      const etag = res.headers.get('etag')
      return etag ? etag.replace(/"/g, '') : null
    } catch {
      return null
    }
  }

  const uploadFileOrDataUrl = async (fileOrDataUrl: File | string): Promise<{ url: string; etag?: string }> => {
    const cloudName = process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME
    const uploadPreset = process.env.NEXT_PUBLIC_CLOUDINARY_UPLOAD_PRESET

    if (cloudName && uploadPreset) {
      try {
        const formData = new FormData()
        formData.append('file', fileOrDataUrl)
        formData.append('upload_preset', uploadPreset)
        formData.append('folder', 'ashandloom/products')

        const res = await fetch(`https://api.cloudinary.com/v1_1/${cloudName}/image/upload`, {
          method: 'POST',
          body: formData,
        })

        if (res.ok) {
          const data = await res.json()
          if (data.secure_url) {
            return { url: data.secure_url as string, etag: data.etag as string | undefined }
          }
        }
      } catch (err) {
        console.warn('Cloudinary upload failed, falling back to local data URL:', err)
      }
    }

    if (typeof fileOrDataUrl === 'string') {
      return { url: fileOrDataUrl }
    }

    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader()
      reader.onload = () => {
        if (typeof reader.result === 'string') resolve(reader.result)
        else reject(new Error('Failed to read image file'))
      }
      reader.onerror = () => reject(new Error('Failed to read image file'))
      reader.readAsDataURL(fileOrDataUrl)
    })
    return { url: dataUrl }
  }

  const processFiles = async (fileList: FileList | File[]) => {
    const remainingSlots = maxImages - images.length
    if (remainingSlots <= 0) {
      setUploadError(`Maximum ${maxImages} images allowed per product.`)
      return
    }

    const picked = Array.from(fileList)
      .filter((f) => f.type.startsWith('image/'))
      .slice(0, remainingSlots)

    if (picked.length === 0) return

    setUploadError(null)
    setIsUploading(true)
    try {
      const existingEtags = new Set<string>(
        (await Promise.all(images.map((u) => getImageEtag(u)))).filter((e): e is string => Boolean(e))
      )
      const uploadedUrls: string[] = []
      let skippedDuplicateCount = 0

      for (const file of picked) {
        const { url, etag } = await uploadFileOrDataUrl(file)
        if ((etag && existingEtags.has(etag)) || images.includes(url) || uploadedUrls.includes(url)) {
          skippedDuplicateCount++
          continue
        }
        if (etag) existingEtags.add(etag)
        uploadedUrls.push(url)
      }

      if (uploadedUrls.length > 0) {
        onChange([...images, ...uploadedUrls].slice(0, maxImages))
      }
      if (skippedDuplicateCount > 0) {
        setUploadError(
          `${skippedDuplicateCount} duplicate photo${skippedDuplicateCount > 1 ? 's were' : ' was'} skipped because the same image is already uploaded.`
        )
      }
    } catch {
      setUploadError('Failed to upload one or more images. Please try again.')
    } finally {
      setIsUploading(false)
    }
  }

  const handleFileInputChange = (e: ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      processFiles(e.target.files)
    }
    e.target.value = ''
  }

  const handleMakeMain = (index: number) => {
    if (index <= 0 || index >= images.length) return
    const selected = images[index]
    const updated = [selected, ...images.filter((_, i) => i !== index)]
    onChange(updated)
  }

  const handleRemove = (index: number) => {
    onChange(images.filter((_, i) => i !== index))
  }

  const handleCropComplete = async (croppedDataUrl: string) => {
    if (cropIndex === null) return
    setIsUploading(true)
    try {
      const { url: finalUrl } = await uploadFileOrDataUrl(croppedDataUrl)
      const updated = images.map((img, i) => (i === cropIndex ? finalUrl : img))
      onChange(updated)
    } finally {
      setIsUploading(false)
      setCropIndex(null)
    }
  }

  const canAddMore = images.length < maxImages

  return (
    <div>
      <input
        ref={fileInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif"
        multiple
        style={{ display: 'none' }}
        onChange={handleFileInputChange}
      />

      {/* Uploaded Images Grid (1 to 5 images, first = Main) */}
      {images.length > 0 && (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(112px, 1fr))',
            gap: '10px',
            marginBottom: canAddMore ? '12px' : '0',
          }}
        >
          {images.map((imgUrl, idx) => {
            const isMain = idx === 0
            const isHoverAlt = idx === 1
            return (
              <div
                key={`${idx}-${imgUrl.slice(0, 32)}`}
                style={{
                  position: 'relative',
                  borderRadius: '10px',
                  overflow: 'hidden',
                  border: isMain ? '2px solid #D4AF37' : '1px solid #E2D9CC',
                  background: '#FAF8F5',
                  boxShadow: isMain ? '0 4px 12px rgba(212, 175, 55, 0.22)' : 'none',
                  display: 'flex',
                  flexDirection: 'column',
                }}
              >
                {/* Aspect Image Frame */}
                <div style={{ position: 'relative', width: '100%', paddingBottom: '115%', background: '#F3EFE9' }}>
                  <img
                    src={imgUrl}
                    alt={`Product photo ${idx + 1}`}
                    style={{
                      position: 'absolute',
                      inset: 0,
                      width: '100%',
                      height: '100%',
                      objectFit: 'cover',
                    }}
                  />

                  {/* Role Badge */}
                  <span
                    style={{
                      position: 'absolute',
                      top: '6px',
                      left: '6px',
                      padding: '2px 6px',
                      borderRadius: '4px',
                      fontSize: '8px',
                      fontWeight: 800,
                      letterSpacing: '0.05em',
                      textTransform: 'uppercase',
                      background: isMain ? '#D4AF37' : isHoverAlt ? '#1C1917' : 'rgba(28, 25, 23, 0.72)',
                      color: isMain ? '#1C1917' : '#FFFFFF',
                    }}
                  >
                    {isMain ? 'Main' : isHoverAlt ? '2nd Hover' : `#${idx + 1}`}
                  </span>

                  {/* Remove Button */}
                  <button
                    type="button"
                    onClick={() => handleRemove(idx)}
                    title="Remove photo"
                    style={{
                      position: 'absolute',
                      top: '6px',
                      right: '6px',
                      width: '22px',
                      height: '22px',
                      borderRadius: '50%',
                      border: 'none',
                      background: 'rgba(220, 38, 38, 0.9)',
                      color: '#FFFFFF',
                      fontSize: '10px',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <i className="fas fa-times"></i>
                  </button>
                </div>

                {/* Card Footer Actions */}
                <div
                  style={{
                    display: 'flex',
                    gap: '4px',
                    padding: '5px',
                    background: '#FFFFFF',
                    borderTop: '1px solid #ECE7E1',
                  }}
                >
                  {!isMain && (
                    <button
                      type="button"
                      onClick={() => handleMakeMain(idx)}
                      style={{
                        flex: 1,
                        padding: '4px 5px',
                        borderRadius: '5px',
                        border: '1px solid rgba(212, 175, 55, 0.5)',
                        background: '#FFFDF7',
                        color: '#996515',
                        fontSize: '8.5px',
                        fontWeight: 700,
                        cursor: 'pointer',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      Set Main
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setCropIndex(idx)}
                    style={{
                      flex: isMain ? 1 : 'none',
                      padding: '4px 7px',
                      borderRadius: '5px',
                      border: '1px solid #E2E8F0',
                      background: '#F8FAFC',
                      color: '#374151',
                      fontSize: '8.5px',
                      fontWeight: 600,
                      cursor: 'pointer',
                    }}
                  >
                    <i className="fas fa-crop-alt" style={{ marginRight: isMain ? '4px' : 0 }}></i>
                    {isMain && 'Crop'}
                  </button>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* Upload Dropzone (Shown when fewer than 5 images) */}
      {canAddMore && (
        <div
          onClick={() => !isUploading && fileInputRef.current?.click()}
          onDragOver={(e) => {
            e.preventDefault()
            setIsDragging(true)
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={(e) => {
            e.preventDefault()
            setIsDragging(false)
            if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
              processFiles(e.dataTransfer.files)
            }
          }}
          style={{
            padding: images.length === 0 ? '22px 16px' : '12px 14px',
            borderRadius: '10px',
            border: isDragging ? '2px dashed #C5A059' : '2px dashed #E2D9CC',
            background: isDragging ? 'rgba(197, 160, 89, 0.08)' : '#FAFAF7',
            cursor: isUploading ? 'wait' : 'pointer',
            textAlign: 'center',
            transition: 'all 0.2s ease',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <i
              className={`fas ${isUploading ? 'fa-spinner fa-spin' : 'fa-cloud-upload-alt'}`}
              style={{ fontSize: images.length === 0 ? '18px' : '14px', color: '#C5A059' }}
            ></i>
            <span style={{ fontSize: '11px', fontWeight: 700, color: '#1E293B' }}>
              {isUploading
                ? 'Uploading photos...'
                : images.length === 0
                  ? 'Upload Product Photos (1 to 5 images)'
                  : `Add More Photos (${images.length}/${maxImages} uploaded)`}
            </span>
          </div>
          <div style={{ fontSize: '9px', color: '#64748B', marginTop: '3px' }}>
            First image is automatically the Main photo • JPG, PNG, WebP
          </div>
        </div>
      )}

      {uploadError && (
        <div style={{ marginTop: '6px', fontSize: '9.5px', color: '#DC2626', fontWeight: 600 }}>
          {uploadError}
        </div>
      )}

      {cropIndex !== null && images[cropIndex] && (
        <ImageCropperModal
          isOpen={true}
          imageSrc={images[cropIndex]}
          onClose={() => setCropIndex(null)}
          onCropComplete={handleCropComplete}
          initialAspectRatio="3:4"
          title={`Crop Product Photo #${cropIndex + 1}`}
          enableCircleMask={false}
        />
      )}
    </div>
  )
}
