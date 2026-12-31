import { DEFAULT_MODEL } from './data/models';
import { CompareCard } from './components/CompareCard';
import { GarmentInfo } from './components/GarmentInfo';
import { Header } from './components/Header';
import { LookbookDrawer } from './components/LookbookDrawer';
import { PersonPanel } from './components/PersonPanel';
import { Stage } from './components/Stage';
import { Toasts } from './components/Toasts';
import { Wardrobe } from './components/Wardrobe';
import { useFittingRoom } from './hooks/useFittingRoom';
import { clamp } from './lib/geometry';

export default function App() {
  const fr = useFittingRoom();
  const {
    machine,
    phase,
    error,
    wornGarment,
    currentGarment,
    canUndo,
    canExport,
    showBefore,
    toasts,
    lookbook,
    lookbookOpen,
    exporting,
    upload,
    uploadBusy,
    uploadProgress,
    personActive,
    garments,
    person,
  } = fr;

  const personResult =
    upload.task?.status === 'succeeded' && upload.task.resultImage
      ? { image: upload.task.resultImage, garmentId: upload.task.garmentId }
      : null;
  const usePersonResult = personActive && !!personResult && !!wornGarment && personResult.garmentId === wornGarment.id;
  const canHoldCompare = !!wornGarment && phase === 'worn';

  const beforeSrc =
    personActive && upload.personImage
      ? upload.personImage.dataUrl
      : (fr.beforeShot ?? DEFAULT_MODEL.image);
  const afterSrc = usePersonResult ? personResult!.image : fr.afterShot;
  const compareAspect =
    personActive && upload.personImage
      ? clamp(upload.personImage.width / upload.personImage.height, 0.56, 0.82)
      : 0.72;

  return (
    <div className="app">
      <Header
        phase={phase}
        canUndo={canUndo}
        canExport={canExport}
        exporting={exporting}
        savedCount={lookbook.length}
        onUndo={fr.undo}
        onReset={fr.reset}
        onSave={() => void fr.saveCurrentLook()}
        onDownload={() => void fr.downloadCurrentLook()}
        onOpenLookbook={fr.openLookbook}
      />

      <main className="layout">
        <div className="col-stage">
          <Stage
            phase={phase}
            dragGarmentId={machine.dragGarmentId}
            wornGarmentId={machine.wornGarmentId}
            fittingToken={machine.fittingToken}
            showBefore={showBefore}
            person={person}
            interactionRef={fr.interactionRef}
            fitStartRef={fr.fitStartRef}
            apiRef={fr.stageApiRef}
            perf={fr.perf}
            webglOk={fr.webglOk}
            retryKey={fr.modelRetryKey}
            garmentReloadKeys={fr.garmentReloadKeys}
            onModelProgress={fr.handleModelProgress}
            onModelReady={fr.handleModelReady}
            onModelError={fr.handleModelError}
            onGarmentError={fr.handleGarmentError}
            onFittingDone={fr.handleFittingDone}
            onZoneChange={fr.handleZoneChange}
            onStageGarmentPick={fr.onStageGarmentPick}
            stageWrapRef={fr.stageWrapRef}
            modelState={fr.modelState}
            personActive={personActive}
            canHoldCompare={canHoldCompare}
            onHoldCompare={fr.setCompareHold}
            onRetryFit={fr.retryFit}
            onDismissError={fr.dismissError}
            onRetryModel={fr.retryModel}
            onResetCamera={() => fr.stageApiRef.current?.resetCamera()}
            error={error}
            personLabel={personActive && person ? '我的照片' : DEFAULT_MODEL.name}
            personSub={personActive && person ? person.image.fileName : DEFAULT_MODEL.subtitle}
          />
          <CompareCard
            beforeSrc={beforeSrc}
            afterSrc={afterSrc}
            aspect={compareAspect}
            hasWorn={!!wornGarment && phase === 'worn'}
            afterLabel={usePersonResult ? '试穿后 · 真人结果' : '试穿后 · 3D 上身'}
          />
        </div>

        <div className="col-panel">
          <Wardrobe
            garments={garments}
            wornGarmentId={machine.wornGarmentId}
            dragGarmentId={machine.dragGarmentId}
            phase={phase}
            onBeginDrag={fr.beginDrag}
            onQuickFit={fr.quickFit}
          />
          <GarmentInfo garment={currentGarment} phase={phase} wornGarmentId={machine.wornGarmentId} />
          <PersonPanel
            upload={upload}
            busy={uploadBusy}
            progress={uploadProgress}
            personActive={personActive}
            providerLabel={fr.providerLabel}
            isMock={fr.isMock}
            faultInjection={fr.faultInjection}
            wornGarmentName={wornGarment?.name ?? null}
            onPickFile={(file) => void fr.handleUploadFile(file)}
            onUseSample={() => void fr.useSamplePhoto()}
            onRetry={() => void fr.retryUpload()}
            onRestoreDefault={fr.restoreDefaultModel}
            onDownloadResult={fr.downloadPersonResult}
            onToggleFault={fr.setFaultInjection}
          />
        </div>
      </main>

      <footer className="site-footer">
        <span>MIRRA · 3D 虚拟试衣间 MVP</span>
        <span className="dot">·</span>
        <span>试穿引擎：{fr.providerLabel}</span>
        <span className="dot">·</span>
        <span>Three.js WebGL · GLB 模特 / 3D 服装 / 骨骼绑定 / 布料近似</span>
      </footer>

      <LookbookDrawer
        open={lookbookOpen}
        items={lookbook}
        onClose={fr.closeLookbook}
        onRemove={fr.removeSavedLook}
        onDownload={fr.downloadSavedLook}
      />

      <Toasts items={toasts} />
    </div>
  );
}
