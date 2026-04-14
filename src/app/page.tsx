'use client'

import { useState, useRef, useEffect, Suspense, useCallback } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { OrbitControls, useGLTF, Environment, ContactShadows, Html } from '@react-three/drei'
import { Vector3 } from 'three'
import * as THREE from 'three'
import { MeshoptDecoder } from 'meshoptimizer'
import { SVGRenderer } from 'three-stdlib'

// Color presets
const COLOR_PRESETS = [
  { name: 'White', color: '#ffffff' },
  { name: 'Silver', color: '#c0c0c0' },
  { name: 'Gray', color: '#808080' },
  { name: 'Black', color: '#1a1a1a' },
  { name: 'Red', color: '#cc0000' },
  { name: 'Maroon', color: '#660000' },
  { name: 'Orange', color: '#ff6600' },
  { name: 'Gold', color: '#daa520' },
  { name: 'Yellow', color: '#ffcc00' },
  { name: 'Green', color: '#006600' },
  { name: 'Teal', color: '#008080' },
  { name: 'Blue', color: '#0066cc' },
  { name: 'Navy', color: '#000066' },
  { name: 'Purple', color: '#660099' },
  { name: 'Pink', color: '#ff69b4' },
]

const EMIRATES = ['Dubai', 'Abu Dhabi', 'Sharjah', 'Ajman', 'RAK', 'Fujairah', 'UAQ']
const CATEGORIES = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('')

// Car Model Component
function CarModel({ bodyColor, plateNumber, category, emirate, showPlate, plateTextColor }: {
  bodyColor: string
  plateNumber: string
  category: string
  emirate: string
  showPlate: boolean
  plateTextColor: string
}) {
  const { scene, materials } = useGLTF('/car.glb', undefined, undefined, (loader) => {
    loader.setMeshoptDecoder(MeshoptDecoder)
  })
  const modelRef = useRef<THREE.Group>(null)
  const plateTextureRef = useRef<THREE.CanvasTexture | null>(null)

  // Center the model on load
  useEffect(() => {
    if (!modelRef.current) return

    // Reset positions first
    scene.position.set(0, 0, 0)
    modelRef.current.position.set(0, 0, 0)
    scene.updateMatrixWorld(true)

    const box = new THREE.Box3().setFromObject(scene)
    const center = box.getCenter(new THREE.Vector3())

    // Offset the scene within the group so group center = car center
    scene.position.set(-center.x, -box.min.y, -center.z)
  }, [scene])

  // Create plate texture
  useEffect(() => {
    let targetWidth = 1024
    let targetHeight = 770 // Default fallback

    // Dynamically get the frame size from the 3D mesh
    scene.traverse((child) => {
      if (child instanceof THREE.Mesh && (child.name === 'plate-frame')) {
        child.geometry.computeBoundingBox()
        const bbox = child.geometry.boundingBox
        if (bbox) {
          const size = new THREE.Vector3()
          bbox.getSize(size)
          // Find the two largest dimensions (width and height), ignoring thickness
          const dims = [Math.abs(size.x), Math.abs(size.y), Math.abs(size.z)].sort((a, b) => b - a)
          if (dims[0] > 0 && dims[1] > 0) {
            const aspect = dims[0] / dims[1]
            targetWidth = 2048  // Higher resolution for sharp text
            targetHeight = Math.floor(2048 / aspect)
          }
        }
      }
    })

    const canvas = document.createElement('canvas')
    canvas.width = targetWidth
    canvas.height = targetHeight
    const ctx = canvas.getContext('2d')!

    const w = canvas.width
    const h = canvas.height
    // Padding adjustments: 5% less horizontal (wider), 2% shifted up
    const paddingX = 0 // 7.5% horizontal padding
    const paddingTop = Math.floor(h * 0.11)  // 8% top padding (moved 2% up)
    const paddingBottom = Math.floor(h * 0.12)  // 12% bottom padding
    const padding = paddingX  // For compatibility

    // === UAE LICENSE PLATE - AUTHENTIC DESIGN ===
    const innerW = w - paddingX * 2
    const innerH = h - paddingTop - paddingBottom
    const plateX = paddingX
    const plateY = paddingTop
    const plateW = innerW
    const plateH = innerH

    // White plate background
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, w, h)

    // Main plate with gradient
    const gradient = ctx.createLinearGradient(plateX, plateY, plateX, plateY + plateH)
    gradient.addColorStop(0, '#ffffff')
    gradient.addColorStop(1, '#f5f5f5')
    ctx.fillStyle = gradient
    ctx.fillRect(plateX, plateY, plateW, plateH)

    // Black outer border
    ctx.strokeStyle = '#000000'
    ctx.lineWidth = Math.max(6, plateH * 0.02)
    ctx.strokeRect(plateX + 3, plateY + 3, plateW - 6, plateH - 6)

    // === RED HEADER BAR (UAE Style) ===
    const headerH = plateH * 0.26
    const headerGrad = ctx.createLinearGradient(plateX, plateY + 6, plateX, plateY + 6 + headerH)
    headerGrad.addColorStop(0, '#9B1B1B')  // Lighter red at top
    headerGrad.addColorStop(1, '#7B0000')  // Darker red at bottom
    ctx.fillStyle = headerGrad
    ctx.fillRect(plateX + 6, plateY + 6, plateW - 12, headerH)

    // Emirate name in header - WHITE text
    ctx.fillStyle = '#ffffff'
    ctx.font = `bold ${Math.floor(headerH * 0.60)}px Arial, sans-serif`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(emirate.toUpperCase(), w / 2, plateY + 6 + headerH / 2)

    // === MAIN CONTENT AREA ===
    const contentTop = plateY + 6 + headerH + 8
    const contentH = plateH - headerH - 35

    // Category letter - LEFT side
    ctx.fillStyle = plateTextColor || '#000000'
    ctx.font = `bold ${Math.floor(contentH * 0.55)}px Arial, sans-serif`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    const catX = plateX + plateW * 0.15
    const textY = contentTop + contentH * 0.48
    ctx.fillText(category, catX, textY)

    // Vertical separator line
    const sepLineX = plateX + plateW * 0.27
    ctx.strokeStyle = plateTextColor || '#000000'
    ctx.lineWidth = Math.max(3, plateH * 0.012)
    ctx.beginPath()
    ctx.moveTo(sepLineX, contentTop + 8)
    ctx.lineTo(sepLineX, contentTop + contentH - 8)
    ctx.stroke()

    // Plate NUMBER - RIGHT side (larger area)
    ctx.font = `bold ${Math.floor(contentH * 0.55)}px Arial, sans-serif`
    ctx.textAlign = 'center'
    const numX = plateX + plateW * 0.63
    ctx.fillText(plateNumber, numX, textY)

    // === UAE TEXT AT BOTTOM ===
    ctx.fillStyle = '#333333'
    ctx.font = `bold ${Math.floor(plateH * 0.09)}px Arial, sans-serif`
    ctx.textAlign = 'center'
    ctx.fillText('U.A.E.', w / 2, plateY + plateH - plateH * 0.06)

    const newTexture = new THREE.CanvasTexture(canvas)
    newTexture.flipY = false
    newTexture.colorSpace = THREE.SRGBColorSpace
    // Sharp texture filtering for crisp text
    newTexture.minFilter = THREE.LinearFilter
    newTexture.magFilter = THREE.LinearFilter
    newTexture.generateMipmaps = false  // Disable mipmaps for sharper text
    newTexture.anisotropy = 16  // Max anisotropic filtering
    newTexture.needsUpdate = true
    plateTextureRef.current = newTexture

    // Find and update the platenumber material
    scene.traverse((child) => {
      if (child instanceof THREE.Mesh) {
        const mats = Array.isArray(child.material) ? child.material : [child.material]
        mats.forEach((mat) => {
          if (mat.name === 'platenumber') {
            if (mat instanceof THREE.MeshStandardMaterial || mat instanceof THREE.MeshBasicMaterial) {
              mat.map = newTexture
              mat.map.needsUpdate = true
              mat.needsUpdate = true
            }
          }
        })
      }
    })

    return () => {
      newTexture.dispose()
    }
  }, [scene, plateNumber, category, emirate, plateTextColor])

  // Update car body material color
  useEffect(() => {
    scene.traverse((child) => {
      if (child instanceof THREE.Mesh) {
        const mats = Array.isArray(child.material) ? child.material : [child.material]
        mats.forEach((mat, index) => {
          // Target palette materials and car_paint
          const isCarBody = mat.name === 'car_paint' ||
            mat.name?.startsWith('PaletteMaterial')

          if (isCarBody && mat instanceof THREE.MeshStandardMaterial) {
            // Remove texture to allow color to show
            mat.map = null
            mat.color = new THREE.Color(bodyColor)
            mat.metalness = 0.8
            mat.roughness = 0.25
            mat.envMapIntensity = 1.0
            mat.needsUpdate = true
          }
        })
      }
    })
  }, [scene, bodyColor])

  // Toggle plate visibility
  useEffect(() => {
    scene.traverse((child) => {
      if (child.name === 'plate-frame' || child.name === 'platenumber') {
        child.visible = showPlate
      }
      if (child instanceof THREE.Mesh) {
        const mats = Array.isArray(child.material) ? child.material : [child.material]
        mats.forEach((mat) => {
          if (mat.name === 'platenumber') {
            mat.visible = showPlate
          }
        })
      }
    })
  }, [scene, showPlate])

  // Auto-rotate (disabled)
  // useFrame((state, delta) => {
  //   if (modelRef.current) {
  //     modelRef.current.rotation.y += delta * 0.3
  //   }
  // })

  return (
    <group ref={modelRef}>
      <primitive object={scene} scale={1} />
    </group>
  )
}

// Loading component
function Loader() {
  return (
    <Html center>
      <div className="text-white text-xl">Loading 3D Model...</div>
    </Html>
  )
}

// Capture helper component
function CaptureHelper({ captureRef }: { captureRef: React.MutableRefObject<((view: 'front' | 'back', format?: 'png' | 'svg') => void) | null> }) {
  const { gl, scene, camera } = useThree()
  
  useEffect(() => {
    captureRef.current = (view: 'front' | 'back', format = 'png') => {
      const originalPosition = camera.position.clone()
      
      // Position camera for front or back view
      const distance = 6
      const height = 1.2
      if (view === 'front') {
        camera.position.set(0, height, distance)
      } else {
        camera.position.set(0, height, -distance)
      }
      camera.lookAt(0, 0.8, 0)
      camera.updateProjectionMatrix()
      
      // Render & capture
      if (format === 'svg') {
        try {
          const svgRenderer = new SVGRenderer()
          svgRenderer.setSize(window.innerWidth || 1920, window.innerHeight || 1080)
          svgRenderer.render(scene, camera)
          
          const serializer = new XMLSerializer()
          const svgData = serializer.serializeToString(svgRenderer.domElement)
          const blob = new Blob([svgData], { type: 'image/svg+xml;charset=utf-8' })
          const dataUrl = URL.createObjectURL(blob)
          
          const link = document.createElement('a')
          link.download = `car-${view}-view.svg`
          link.href = dataUrl
          link.click()
          URL.revokeObjectURL(dataUrl)
        } catch (err) {
          console.error("SVG Render failed", err)
          alert("Could not export SVG. Models might be too complex.")
        }
      } else {
        gl.render(scene, camera)
        const dataUrl = gl.domElement.toDataURL('image/png')
        
        // Download
        const link = document.createElement('a')
        link.download = `car-${view}-view.png`
        link.href = dataUrl
        link.click()
      }
      
      // Restore camera
      camera.position.copy(originalPosition)
      camera.lookAt(0, 0.8, 0)
      camera.updateProjectionMatrix()
      gl.render(scene, camera)
    }
  }, [gl, scene, camera, captureRef])
  
  return null
}

// Scene component
function Scene({ bodyColor, plateNumber, category, emirate, showPlate, captureRef, showBackground, plateTextColor }: {
  bodyColor: string
  plateNumber: string
  category: string
  emirate: string
  showPlate: boolean
  captureRef: React.MutableRefObject<((view: 'front' | 'back', format?: 'png' | 'svg') => void) | null>
  showBackground: boolean
  plateTextColor: string
}) {
  return (
    <>
      <ambientLight intensity={0.5} />
      <spotLight position={[10, 10, 10]} angle={0.15} penumbra={1} intensity={1} castShadow />
      <spotLight position={[-10, 10, -10]} angle={0.15} penumbra={1} intensity={0.5} />
      <pointLight position={[0, 10, 0]} intensity={0.5} />

      <Suspense fallback={<Loader />}>
        <CarModel
          bodyColor={bodyColor}
          plateNumber={plateNumber}
          category={category}
          emirate={emirate}
          showPlate={showPlate}
          plateTextColor={plateTextColor}
        />
        <Environment preset="sunset" background={showBackground} blur={0.5} />
        {showBackground && <ContactShadows position={[0, 0, 0]} opacity={0.5} scale={15} blur={2} far={4} />}
      </Suspense>

      <OrbitControls
        enablePan={false}
        enableRotate={true}
        minPolarAngle={Math.PI / 2.2}
        maxPolarAngle={Math.PI / 2.2}
        minDistance={6}
        maxDistance={10}
        target={[0, 0.8, 0]}
      />
      
      <CaptureHelper captureRef={captureRef} />
    </>
  )
}

// UAE License Plate Preview Component
function UAELicensePlate({ plateNumber, category, emirate, plateTextColor }: {
  plateNumber: string; category: string; emirate: string; plateTextColor: string
}) {
  return (
    <div className="select-none" style={{ width: '180px', height: '50px' }}>
      <div className="w-full h-full bg-white rounded border-2 border-gray-800 shadow-lg overflow-hidden flex flex-col">
        <div className="bg-gradient-to-b from-gray-100 to-gray-200 flex items-center justify-center border-b border-gray-400" style={{ height: '30%' }}>
          <span className="font-bold text-gray-700 text-xs">{emirate}</span>
        </div>
        <div className="flex-1 flex items-center justify-center bg-white">
          <span className="font-black text-xl" style={{ color: plateTextColor || '#000000' }}>{category}</span>
          <div className="mx-1" style={{ width: '2px', height: '20px', backgroundColor: plateTextColor || '#000000' }} />
          <span className="font-black text-2xl" style={{ color: plateTextColor || '#000000' }}>{plateNumber}</span>
        </div>
        <div className="text-center pb-1">
          <span className="text-gray-500 text-xs">U.A.E.</span>
        </div>
      </div>
    </div>
  )
}

export default function Home() {
  const [mounted, setMounted] = useState(false)
  const [selectedColorIndex, setSelectedColorIndex] = useState(0)

  const [plateNumber, setPlateNumber] = useState('12345')
  const [category, setCategory] = useState('A')
  const [emirate, setEmirate] = useState('Dubai')
  const [showPlate, setShowPlate] = useState(true)
  const [showBackground, setShowBackground] = useState(true)
  const [plateTextColor, setPlateTextColor] = useState('#000000')
  const [customBodyColor, setCustomBodyColor] = useState('#1a1a1a')
  
  const captureRef = useRef<((view: 'front' | 'back', format?: 'png' | 'svg') => void) | null>(null)

  const selectedColor = COLOR_PRESETS[selectedColorIndex]
  const activeBodyColor = selectedColorIndex >= 0 ? selectedColor.color : customBodyColor

  const handleDownload = useCallback((view: 'front' | 'back', format: 'png' | 'svg' = 'png') => {
    if (captureRef.current) {
      captureRef.current(view, format)
    }
  }, [])

  useEffect(() => {
    setMounted(true)
  }, [])

  return (
    <main className="min-h-screen bg-gradient-to-br from-slate-900 via-gray-900 to-slate-900 p-4 md:p-8">
      <div className="max-w-7xl mx-auto">
        <div className="text-center mb-6">
          <h1 className="text-3xl md:text-4xl font-bold text-white mb-2">🚗 3D Car Configurator</h1>
          <p className="text-gray-400">
            Interactive 3D model with real-time color changes
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
          {/* Controls */}
          <div className="bg-gray-800/90 rounded-xl shadow-xl p-5 space-y-5">
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">
                Body Color: <span className="text-blue-400">{selectedColor.name}</span>
              </label>
              <div className="grid grid-cols-6 gap-2">
                {COLOR_PRESETS.map((preset, i) => (
                  <button
                    key={preset.name}
                    onClick={() => { setSelectedColorIndex(i); setCustomBodyColor(preset.color) }}
                    className={`w-10 h-10 rounded-full border-2 transition-all ${selectedColorIndex === i ? 'border-white ring-2 ring-blue-500 scale-110' : 'border-gray-600'}`}
                    style={{ backgroundColor: preset.color }}
                    title={preset.name}
                  />
                ))}
                <div className="flex flex-col items-center justify-center">
                  <input
                    type="color"
                    value={activeBodyColor}
                    onChange={(e) => { setSelectedColorIndex(-1); setCustomBodyColor(e.target.value) }}
                    className="w-10 h-10 p-0 border-0 rounded-full cursor-pointer overflow-hidden"
                    title="Custom Paint Color"
                  />
                </div>
              </div>
            </div>

            <div className="space-y-3 border-t border-gray-700 pt-4">
              <div className="flex items-center justify-between">
                <label className="text-sm font-medium text-gray-300">🔢 License Plate</label>
                <button onClick={() => setShowPlate(!showPlate)} className={`px-3 py-1 rounded text-xs font-medium ${showPlate ? 'bg-green-600 text-white' : 'bg-gray-600 text-gray-300'}`}>{showPlate ? 'ON' : 'OFF'}</button>
              </div>

              <select value={emirate} onChange={(e) => setEmirate(e.target.value)} className="w-full bg-gray-700 text-white rounded-lg px-3 py-2 text-sm border border-gray-600">
                {EMIRATES.map((e) => <option key={e}>{e}</option>)}
              </select>

              <div className="grid grid-cols-3 gap-2">
                <select value={category} onChange={(e) => setCategory(e.target.value)} className="bg-gray-700 text-white rounded-lg px-2 py-2 text-sm border border-gray-600">
                  {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
                </select>
                <input type="text" value={plateNumber} onChange={(e) => setPlateNumber(e.target.value.replace(/\D/g, '').slice(0, 5))} className="col-span-2 bg-gray-700 text-white rounded-lg px-3 py-2 text-sm border border-gray-600" placeholder="12345" />
              </div>
              <div className="flex items-center justify-between">
                <label className="text-sm text-gray-300">Text Color</label>
                <input
                  type="color"
                  value={plateTextColor}
                  onChange={(e) => setPlateTextColor(e.target.value)}
                  className="w-8 h-8 p-0 border-0 rounded cursor-pointer overflow-hidden"
                />
              </div>
            </div>

            <div className="bg-gray-700/50 rounded-lg p-3 flex justify-center">
              <UAELicensePlate plateNumber={plateNumber || '00000'} category={category} emirate={emirate} plateTextColor={plateTextColor} />
            </div>

            <div className="text-xs text-gray-500 text-center">
              🖱️ Drag to rotate • Scroll to zoom
            </div>

            <div className="border-t border-gray-700 pt-4 space-y-3">
              <label className="block text-sm font-medium text-gray-300">📥 Export & Download</label>
              
              <div className="space-y-2">
                <div className="text-xs text-gray-400 font-semibold mb-1 uppercase tracking-wider">PNG Output</div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    onClick={() => handleDownload('front', 'png')}
                    className="bg-blue-600 hover:bg-blue-700 text-white px-3 py-2 rounded-lg text-sm font-medium transition-colors"
                  >
                    Front View
                  </button>
                  <button
                    onClick={() => handleDownload('back', 'png')}
                    className="bg-blue-600 hover:bg-blue-700 text-white px-3 py-2 rounded-lg text-sm font-medium transition-colors"
                  >
                    Back View
                  </button>
                </div>
              </div>
              
              <div className="space-y-2 pt-2 border-t border-gray-700/50">
                <div className="text-xs text-amber-400 font-semibold mb-1 uppercase tracking-wider">SVG Output (Beta)</div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    onClick={() => handleDownload('front', 'svg')}
                    className="bg-indigo-600 hover:bg-indigo-700 text-white px-3 py-2 rounded-lg text-sm font-medium transition-colors"
                  >
                    SVG Front
                  </button>
                  <button
                    onClick={() => handleDownload('back', 'svg')}
                    className="bg-indigo-600 hover:bg-indigo-700 text-white px-3 py-2 rounded-lg text-sm font-medium transition-colors"
                  >
                    SVG Back
                  </button>
                </div>
                <p className="text-[10px] text-gray-500 leading-tight">Note: SVGs export clear unlit geometry. 3D features like lighting and textures (including the license plate graphics) are not supported by the SVG renderer.</p>
              </div>
            </div>
          </div>

          {/* 3D Viewer */}
          <div className="lg:col-span-3 bg-gray-800/90 rounded-xl shadow-xl overflow-hidden" style={{ height: '600px' }}>
            {mounted && (
              <Canvas
                camera={{ position: [0, 1.5, 7], fov: 45 }}
                shadows
                gl={{ preserveDrawingBuffer: true, antialias: true, alpha: true }}
              >
                <Scene
                  bodyColor={activeBodyColor}
                  plateNumber={plateNumber || '00000'}
                  category={category}
                  emirate={emirate}
                  showPlate={showPlate}
                  captureRef={captureRef}
                  showBackground={showBackground}
                  plateTextColor={plateTextColor}
                />
              </Canvas>
            )}
          </div>
        </div>
      </div>
    </main>
  )
}

// Preload the model
useGLTF.preload('/car.glb')
