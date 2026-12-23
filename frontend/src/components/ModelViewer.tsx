import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import { STLLoader } from 'three/examples/jsm/loaders/STLLoader.js'
import { OBJLoader } from 'three/examples/jsm/loaders/OBJLoader.js'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'

interface Props {
  fileUrl: string
  format: 'STL' | 'OBJ'
}

const ModelViewer = ({ fileUrl, format }: Props) => {
  const mountRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!mountRef.current) return

    const width = mountRef.current.clientWidth
    const height = mountRef.current.clientHeight


    const scene = new THREE.Scene()
    scene.background = new THREE.Color(0xf3f4f6)

    const camera = new THREE.PerspectiveCamera(75, width / height, 0.1, 1000)
    camera.position.set(0, 0, 100)

    const renderer = new THREE.WebGLRenderer({ antialias: true })
    renderer.setSize(width, height)
    mountRef.current.appendChild(renderer.domElement)

    const ambientLight = new THREE.AmbientLight(0xffffff, 0.6)
    scene.add(ambientLight)
    const directionalLight = new THREE.DirectionalLight(0xffffff, 0.8)
    directionalLight.position.set(1, 1, 1)
    scene.add(directionalLight)

    const controls = new OrbitControls(camera, renderer.domElement)
    controls.enableDamping = true

    const loadModel = () => {
      if (format === 'STL') {
        const loader = new STLLoader()
        loader.load(fileUrl, (geometry) => {
          geometry.computeBoundingBox()
          geometry.center()

          const material = new THREE.MeshPhongMaterial({
            color: 0x6366f1,
            specular: 0x111111,
            shininess: 200,
          })
          const mesh = new THREE.Mesh(geometry, material)

          const box = new THREE.Box3().setFromObject(mesh)
          const size = box.getSize(new THREE.Vector3())
          const maxDim = Math.max(size.x, size.y, size.z)
          const scale = 50 / maxDim
          mesh.scale.setScalar(scale)

          scene.add(mesh)
          camera.position.set(0, 0, 80)
          controls.update()
        })
      } else if (format === 'OBJ') {
        const loader = new OBJLoader()
        loader.load(fileUrl, (object) => {
          const box = new THREE.Box3().setFromObject(object)
          const center = box.getCenter(new THREE.Vector3())
          object.position.sub(center)

          const size = box.getSize(new THREE.Vector3())
          const maxDim = Math.max(size.x, size.y, size.z)
          const scale = 50 / maxDim
          object.scale.setScalar(scale)

          scene.add(object)
          camera.position.set(0, 0, 80)
          controls.update()
        })
      }
    }

    loadModel()

    const animate = () => {
      requestAnimationFrame(animate)
      controls.update()
      renderer.render(scene, camera)
    }
    animate()

    return () => {
      if (mountRef.current) {
        mountRef.current.removeChild(renderer.domElement)
      }
      renderer.dispose()
    }
  }, [fileUrl, format])

  return (
    <div
      ref={mountRef}
      className="w-full h-96 rounded-xl overflow-hidden"
    />
  )
}

export default ModelViewer