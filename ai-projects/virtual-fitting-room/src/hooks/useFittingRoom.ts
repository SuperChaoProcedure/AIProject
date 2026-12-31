import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import type React from 'react';
import { GARMENTS, garmentInput, getGarment } from '../data/garments';
import { DEFAULT_MODEL, SAMPLE_PERSON_NAME, SAMPLE_PERSON_PATH } from '../data/models';
import { dataUrlToBlob, downloadBlob, downloadDataUrl, resizeDataUrl, timestampSlug } from '../lib/export';
import { clamp, distance } from '../lib/geometry';
import { aiService, aiServiceInfo } from '../services/ai';
import { MockAiService } from '../services/ai/mockAiService';
import { errorMessage, isAbortError } from '../services/ai/types';
import { addLook, deleteLook, loadLookbook, MAX_LOOKS } from '../services/lookbook';
import { fittingReducer, initialFittingState } from '../state/fittingMachine';
import {
  initialUploadFlow,
  isUploadBusy,
  uploadFlowReducer,
  uploadOverallProgress,
} from '../state/uploadFlow';
import { disposeAssetCache, loadGlb } from '../three/glb';
import {
  createInteractionState,
  type FitStartTransform,
  type InteractionState,
  type StageApi,
} from '../three/interaction';
import { computePersonStageLayout } from '../three/layout';
import { detectPerfProfile, isWebGLAvailable } from '../three/perf';
import type {
  Garment,
  ModelType,
  PersonDetection,
  PersonImage,
  SavedLook,
  TryOnTask,
} from '../types';

const DRAG_THRESHOLD = 6;

export interface ToastItem {
  id: number;
  kind: 'info' | 'success' | 'error';
  text: string;
}

interface DragSession {
  pointerId: number | null;
  garmentId: string;
  source: 'wardrobe' | 'stage';
  startX: number;
  startY: number;
  active: boolean;
  originRect: DOMRect | null;
}

interface ModelState {
  status: 'loading' | 'ready' | 'error';
  progress: number;
  error: string | null;
}

const sleep = (ms: number) => new Promise<void>((resolve) => window.setTimeout(resolve, ms));

export function useFittingRoom() {
  const [machine, dispatch] = useReducer(fittingReducer, initialFittingState);
  const [upload, uploadDispatch] = useReducer(uploadFlowReducer, initialUploadFlow);
  const [modelMode, setModelMode] = useState<ModelType>('default');
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [showBefore, setShowBefore] = useState(false);
  const [lookbook, setLookbook] = useState<SavedLook[]>(() => loadLookbook());
  const [lookbookOpen, setLookbookOpen] = useState(false);
  const [faultInjection, setFaultInjectionState] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [modelState, setModelState] = useState<ModelState>({ status: 'loading', progress: 0, error: null });
  const [modelRetryKey, setModelRetryKey] = useState(0);
  const [garmentErrors, setGarmentErrors] = useState<Record<string, string>>({});
  const [garmentReloadKeys, setGarmentReloadKeys] = useState<Record<string, number>>({});
  const [beforeShot, setBeforeShot] = useState<string | null>(null);
  const [afterShot, setAfterShot] = useState<string | null>(null);

  const perf = useMemo(() => detectPerfProfile(), []);
  const webglOk = useMemo(() => isWebGLAvailable(), []);

  const interactionRef = useRef<InteractionState>(createInteractionState());
  const fitStartRef = useRef<FitStartTransform | null>(null);
  const stageApiRef = useRef<StageApi | null>(null);
  const stageWrapRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<DragSession | null>(null);

  const machineRef = useRef(machine);
  machineRef.current = machine;
  const uploadRef = useRef(upload);
  uploadRef.current = upload;
  const modelModeRef = useRef(modelMode);
  modelModeRef.current = modelMode;
  const faultRef = useRef(faultInjection);
  faultRef.current = faultInjection;
  const modelStateRef = useRef(modelState);
  modelStateRef.current = modelState;
  const garmentErrorsRef = useRef(garmentErrors);
  garmentErrorsRef.current = garmentErrors;
  const garmentReloadKeysRef = useRef(garmentReloadKeys);
  garmentReloadKeysRef.current = garmentReloadKeys;
  const showBeforeRef = useRef(showBefore);
  showBeforeRef.current = showBefore;

  const uploadReqRef = useRef(0);
  const pollRef = useRef(0);
  const tryOnKeyRef = useRef('');
  const toastSeq = useRef(0);
  const timersRef = useRef<number[]>([]);

  const pushToast = useCallback((kind: ToastItem['kind'], text: string) => {
    toastSeq.current += 1;
    const id = toastSeq.current;
    setToasts((prev) => [...prev.slice(-2), { id, kind, text }]);
    const timer = window.setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 3000);
    timersRef.current.push(timer);
  }, []);

  /* ------------------------------ 当前模特 / 真人 ------------------------------ */

  const personActive = modelMode === 'person' && !!upload.personImage && !!upload.detection;
  const personActiveRef = useRef(personActive);
  personActiveRef.current = personActive;

  const person = useMemo(
    () => (personActive && upload.personImage && upload.detection ? { image: upload.personImage, detection: upload.detection } : null),
    [personActive, upload.personImage, upload.detection],
  );

  const wornGarment = getGarment(machine.wornGarmentId);
  const currentGarment = getGarment(machine.dragGarmentId) ?? wornGarment;
  const canUndo = machine.history.length > 0;
  const canExport = machine.phase === 'worn' && !!wornGarment;

  const captureStage = useCallback((mime = 'image/png', quality?: number) => {
    return stageApiRef.current?.capture(mime, quality) ?? null;
  }, []);

  /* ------------------------------ 模型 / 服装加载状态 ------------------------------ */

  const handleModelProgress = useCallback((progress: number) => {
    setModelState((prev) => (prev.status === 'loading' ? { ...prev, progress } : prev));
  }, []);

  const handleModelReady = useCallback(() => {
    setModelState({ status: 'ready', progress: 1, error: null });
  }, []);

  const handleModelError = useCallback((message: string) => {
    setModelState({ status: 'error', progress: 0, error: message });
  }, []);

  const retryModel = useCallback(() => {
    disposeAssetCache();
    setGarmentErrors({});
    setModelState({ status: 'loading', progress: 0, error: null });
    setModelRetryKey((k) => k + 1);
  }, []);

  const clearGarmentError = useCallback((garmentId: string) => {
    setGarmentErrors((prev) => {
      if (!(garmentId in prev)) return prev;
      const next = { ...prev };
      delete next[garmentId];
      return next;
    });
    setGarmentReloadKeys((prev) => ({ ...prev, [garmentId]: (prev[garmentId] ?? 0) + 1 }));
  }, []);

  const handleGarmentError = useCallback(
    (garmentId: string, message: string) => {
      setGarmentErrors((prev) => (prev[garmentId] === message ? prev : { ...prev, [garmentId]: message }));
      pushToast('error', `「${getGarment(garmentId)?.name ?? '服装'}」的 3D 模型加载失败`);
    },
    [pushToast],
  );

  // 模特就绪后预加载全部 3D 服装（失败不打扰用户，真正穿到时再提示并支持重试）
  useEffect(() => {
    if (modelState.status !== 'ready') return;
    for (const garment of GARMENTS) loadGlb(garment.garmentMeshUrl).catch(() => {});
  }, [modelState.status]);

  /* ------------------------------ 舞台回调 ------------------------------ */

  const handleFittingDone = useCallback((token: number) => {
    dispatch({ type: 'FITTING_DONE', token });
  }, []);

  const handleZoneChange = useCallback((near: boolean) => {
    if (near) dispatch({ type: 'ENTER_ZONE' });
    else dispatch({ type: 'LEAVE_ZONE' });
  }, []);

  /* ------------------------------ 真人试穿任务 ------------------------------ */

  const startPersonTryOn = useCallback(
    async (personImage: PersonImage, detection: PersonDetection, garmentId: string) => {
      const garment = getGarment(garmentId);
      if (!garment) return;
      void detection;
      tryOnKeyRef.current = `${personImage.id}:${garmentId}`;
      const pollToken = ++pollRef.current;
      try {
        const task = await aiService.tryOnGarment(personImage, garmentInput(garment));
        if (pollToken !== pollRef.current) return;
        uploadDispatch({ type: 'TRYON_STARTED', task });
        for (let i = 0; i < 300; i += 1) {
          await sleep(120);
          if (pollToken !== pollRef.current) return;
          let latest: TryOnTask;
          try {
            latest = await aiService.getTryOnResult(task.id);
          } catch (error) {
            if (pollToken !== pollRef.current) return;
            uploadDispatch({ type: 'TASK_FAILED', error: errorMessage(error, '查询试穿结果失败，请重试。') });
            pushToast('error', errorMessage(error, '查询试穿结果失败，请重试。'));
            return;
          }
          if (pollToken !== pollRef.current) return;
          uploadDispatch({ type: 'TASK_UPDATE', task: latest });
          if (latest.status === 'succeeded') {
            pushToast('success', '真人试穿结果已生成');
            return;
          }
          if (latest.status === 'failed') {
            if (faultRef.current) {
              setFaultInjectionState(false);
              if (aiService instanceof MockAiService) aiService.configure({ failNextTryOn: false });
            }
            pushToast('error', latest.error ?? '生成试穿结果失败，请重试。');
            return;
          }
        }
        uploadDispatch({ type: 'TASK_FAILED', error: '生成试穿结果超时，请重试。' });
      } catch (error) {
        if (pollToken !== pollRef.current) return;
        const message = errorMessage(error, '提交试穿任务失败，请重试。');
        uploadDispatch({ type: 'TASK_FAILED', error: message });
        pushToast('error', message);
      }
    },
    [pushToast],
  );

  const handleUploadFile = useCallback(
    async (file: File) => {
      const requestId = ++uploadReqRef.current;
      pollRef.current += 1;
      tryOnKeyRef.current = '';
      uploadDispatch({ type: 'START', requestId, fileName: file.name, fileSize: file.size });
      try {
        const personImage = await aiService.uploadPersonImage(file, file.name);
        if (requestId !== uploadReqRef.current) return;
        uploadDispatch({ type: 'VALIDATED', requestId, personImage });
        const detection = await aiService.detectPerson(personImage, {
          onProgress: (progress) => {
            if (requestId === uploadReqRef.current) uploadDispatch({ type: 'DETECT_PROGRESS', requestId, progress });
          },
        });
        if (requestId !== uploadReqRef.current) return;
        uploadDispatch({ type: 'DETECTED', requestId, detection });
        setModelMode('person');
        dispatch({ type: 'SET_MODEL_TYPE', modelType: 'person' });
        setShowBefore(false);
        pushToast('success', '已替换为你的照片，继续把衣服拖到她身上吧');
        const wornId = machineRef.current.wornGarmentId;
        if (wornId) void startPersonTryOn(personImage, detection, wornId);
      } catch (error) {
        if (requestId !== uploadReqRef.current || isAbortError(error)) return;
        const message = errorMessage(error, '处理照片时出错，请重试。');
        uploadDispatch({ type: 'FAILED', requestId, error: message });
        pushToast('error', message);
      }
    },
    [pushToast, startPersonTryOn],
  );

  const retryUpload = useCallback(async () => {
    const state = uploadRef.current;
    if (!state.personImage) return;
    if (state.detection) {
      const wornId = machineRef.current.wornGarmentId;
      if (wornId) void startPersonTryOn(state.personImage, state.detection, wornId);
      else uploadDispatch({ type: 'CLEAR_TASK' });
      return;
    }
    const requestId = state.requestId;
    uploadDispatch({ type: 'RETRY_DETECT', requestId });
    try {
      const detection = await aiService.detectPerson(state.personImage, {
        onProgress: (progress) => {
          if (requestId === uploadReqRef.current) uploadDispatch({ type: 'DETECT_PROGRESS', requestId, progress });
        },
      });
      if (requestId !== uploadReqRef.current) return;
      uploadDispatch({ type: 'DETECTED', requestId, detection });
      setModelMode('person');
      dispatch({ type: 'SET_MODEL_TYPE', modelType: 'person' });
      const wornId = machineRef.current.wornGarmentId;
      if (wornId) void startPersonTryOn(state.personImage, detection, wornId);
    } catch (error) {
      if (requestId !== uploadReqRef.current || isAbortError(error)) return;
      const message = errorMessage(error, '人物检测失败，请重试。');
      uploadDispatch({ type: 'FAILED', requestId, error: message });
      pushToast('error', message);
    }
  }, [pushToast, startPersonTryOn]);

  const useSamplePhoto = useCallback(async () => {
    try {
      const response = await fetch(SAMPLE_PERSON_PATH);
      if (!response.ok) throw new Error('示例照片加载失败');
      const blob = await response.blob();
      const file = new File([blob], SAMPLE_PERSON_NAME, { type: blob.type || 'image/webp' });
      await handleUploadFile(file);
    } catch (error) {
      pushToast('error', errorMessage(error, '示例照片加载失败，请直接上传你的照片。'));
    }
  }, [handleUploadFile, pushToast]);

  const restoreDefaultModel = useCallback(() => {
    uploadReqRef.current += 1;
    pollRef.current += 1;
    tryOnKeyRef.current = '';
    uploadDispatch({ type: 'CLEAR' });
    setModelMode('default');
    dispatch({ type: 'SET_MODEL_TYPE', modelType: 'default' });
    pushToast('info', '已恢复默认 3D 模特');
  }, [pushToast]);

  const setFaultInjection = useCallback((value: boolean) => {
    setFaultInjectionState(value);
    if (aiService instanceof MockAiService) aiService.configure({ failNextTryOn: value });
  }, []);

  /* ------------------------------ 拖拽（DOM 卡片 → 3D 场景射线跟随） ------------------------------ */

  const handlersRef = useRef<{
    move: (e: PointerEvent) => void;
    up: (e: PointerEvent) => void;
    cancel: (e: PointerEvent) => void;
  }>({ move: () => {}, up: () => {}, cancel: () => {} });
  const detachListenersRef = useRef<(() => void) | null>(null);

  const winMove = useCallback((e: PointerEvent) => handlersRef.current.move(e), []);
  const winUp = useCallback((e: PointerEvent) => handlersRef.current.up(e), []);
  const winCancel = useCallback((e: PointerEvent) => handlersRef.current.cancel(e), []);

  const attachListeners = useCallback(() => {
    window.addEventListener('pointermove', winMove, { passive: false });
    window.addEventListener('pointerup', winUp);
    window.addEventListener('pointercancel', winCancel);
  }, [winMove, winUp, winCancel]);

  const detachListeners = useCallback(() => {
    window.removeEventListener('pointermove', winMove);
    window.removeEventListener('pointerup', winUp);
    window.removeEventListener('pointercancel', winCancel);
  }, [winMove, winUp, winCancel]);

  detachListenersRef.current = detachListeners;

  // 服装加载失败：试穿中 → 进入 error 状态；拖拽中 → 取消拖拽
  useEffect(() => {
    const cur = machine;
    if (!cur.dragGarmentId) return;
    const err = garmentErrors[cur.dragGarmentId];
    if (!err) return;
    const name = getGarment(cur.dragGarmentId)?.name ?? '服装';
    const message = `「${name}」的 3D 模型加载失败：${err}`;
    if (cur.phase === 'fitting') {
      dispatch({ type: 'FITTING_FAIL', token: cur.fittingToken, message });
    } else if (cur.phase === 'dragging' || cur.phase === 'near-model') {
      if (dragRef.current) {
        detachListenersRef.current?.();
        dragRef.current = null;
      }
      const inter = interactionRef.current;
      inter.pointer.active = false;
      inter.near = false;
      inter.held = null;
      inter.pickedGarment = false;
      dispatch({ type: 'DROP_OUTSIDE' });
    }
  }, [garmentErrors, machine]);

  const endDragCleanup = useCallback(() => {
    detachListeners();
    dragRef.current = null;
    const inter = interactionRef.current;
    inter.pointer.active = false;
    inter.near = false;
    inter.pickedGarment = false;
  }, [detachListeners]);

  const onPointerMove = (event: PointerEvent) => {
    const session = dragRef.current;
    if (!session) return;
    if (session.pointerId !== null && event.pointerId !== session.pointerId) return;
    const inter = interactionRef.current;
    if (!session.active) {
      if (distance(event.clientX, event.clientY, session.startX, session.startY) < DRAG_THRESHOLD) return;
      session.active = true;
      inter.pointer = { active: true, clientX: event.clientX, clientY: event.clientY };
      inter.near = false;
      inter.held = null;
      inter.dragSource = session.source;
      inter.dragOrigin = null;
      if (session.source === 'wardrobe' && session.originRect) {
        const stageRect = stageWrapRef.current?.getBoundingClientRect();
        if (stageRect && stageRect.width > 0 && stageRect.height > 0) {
          const cx = session.originRect.left + session.originRect.width / 2;
          const cy = session.originRect.top + session.originRect.height / 2;
          inter.dragOrigin = {
            ndcX: clamp(((cx - stageRect.left) / stageRect.width) * 2 - 1, -1.25, 1.25),
            ndcY: clamp(-(((cy - stageRect.top) / stageRect.height) * 2 - 1), -1.25, 1.25),
            scale: clamp((session.originRect.width / stageRect.width) * 1.35, 0.2, 0.44),
          };
        }
      }
      setShowBefore(false);
      dispatch({ type: 'PICK_UP', garmentId: session.garmentId });
    }
    inter.pointer.clientX = event.clientX;
    inter.pointer.clientY = event.clientY;
    if (event.cancelable) event.preventDefault();
  };

  const onPointerUp = (event: PointerEvent) => {
    const session = dragRef.current;
    if (!session) return;
    if (session.pointerId !== null && event.pointerId !== session.pointerId) return;
    if (!session.active) {
      endDragCleanup();
      return;
    }
    const inter = interactionRef.current;
    const near = inter.near;
    if (near) {
      fitStartRef.current = inter.held ? { ...inter.held } : null;
      dispatch({ type: 'DROP_IN_ZONE', garmentId: session.garmentId });
    } else {
      dispatch({ type: 'DROP_OUTSIDE' });
    }
    endDragCleanup();
  };

  const onPointerCancel = (event: PointerEvent) => {
    const session = dragRef.current;
    if (!session) return;
    if (session.pointerId !== null && event.pointerId !== session.pointerId) return;
    if (session.active) dispatch({ type: 'DROP_OUTSIDE' });
    endDragCleanup();
  };

  handlersRef.current = { move: onPointerMove, up: onPointerUp, cancel: onPointerCancel };

  const beginDrag = useCallback(
    (event: React.PointerEvent, garment: Garment) => {
      if (event.pointerType === 'mouse' && event.button !== 0) return;
      if (dragRef.current) return;
      if (modelStateRef.current.status !== 'ready') {
        pushToast('info', '3D 模特还在加载中，请稍候');
        return;
      }
      const target = event.currentTarget as HTMLElement;
      const visual = (target.querySelector('[data-drag-visual]') as HTMLElement | null) ?? target;
      const originRect = visual.getBoundingClientRect();
      if (garmentErrorsRef.current[garment.id]) clearGarmentError(garment.id);
      dragRef.current = {
        pointerId: event.pointerId,
        garmentId: garment.id,
        source: 'wardrobe',
        startX: event.clientX,
        startY: event.clientY,
        active: false,
        originRect,
      };
      attachListeners();
    },
    [attachListeners, clearGarmentError, pushToast],
  );

  /** 直接拖动穿在 3D 模特身上的衣服（R3F 射线拾取命中后调用）。 */
  const onStageGarmentPick = useCallback(
    (garmentId: string, clientX: number, clientY: number) => {
      if (dragRef.current) return;
      const cur = machineRef.current;
      if (cur.phase !== 'worn' || cur.wornGarmentId !== garmentId) return;
      if (modelStateRef.current.status !== 'ready') return;
      const inter = interactionRef.current;
      inter.pickedGarment = true;
      inter.dragSource = 'stage';
      inter.dragOrigin = null;
      inter.near = false;
      inter.held = null;
      inter.pointer = { active: true, clientX, clientY };
      setShowBefore(false);
      dragRef.current = {
        pointerId: null,
        garmentId,
        source: 'stage',
        startX: clientX,
        startY: clientY,
        active: true,
        originRect: null,
      };
      attachListeners();
      dispatch({ type: 'PICK_UP', garmentId });
    },
    [attachListeners],
  );

  /* ------------------------------ 点击「试穿」直接上身 ------------------------------ */

  const quickFit = useCallback(
    (garment: Garment) => {
      if (modelStateRef.current.status !== 'ready') {
        pushToast('info', '3D 模特还在加载中，请稍候');
        return;
      }
      if (dragRef.current) return;
      const cur = machineRef.current;
      if (cur.wornGarmentId === garment.id && (cur.phase === 'worn' || cur.phase === 'fitting')) {
        pushToast('info', `已经穿着「${garment.name}」了`);
        return;
      }
      if (garmentErrorsRef.current[garment.id]) clearGarmentError(garment.id);
      const up = uploadRef.current;
      const onPerson = modelModeRef.current === 'person' && !!up.personImage && !!up.detection;
      const wornScale = onPerson && up.personImage && up.detection
        ? computePersonStageLayout(up.personImage.width / up.personImage.height, up.detection.bodyBox).garment.scale
        : 1;
      fitStartRef.current = {
        position: [0.95, 0.35, 1.2],
        rotation: [0.06, -0.55, -0.2],
        scale: wornScale * 0.82,
      };
      setShowBefore(false);
      dispatch({ type: 'FIT_DIRECT', garmentId: garment.id });
    },
    [clearGarmentError, pushToast],
  );

  /* ------------------------------ 真人模式下换衣服自动重跑试穿任务 ------------------------------ */

  useEffect(() => {
    if (modelMode !== 'person') return;
    const state = uploadRef.current;
    if (!state.personImage || !state.detection) return;
    if (state.step === 'idle' || state.step === 'validating' || state.step === 'detecting') return;
    const wornId = machine.wornGarmentId;
    if (!wornId) {
      if (state.task) uploadDispatch({ type: 'CLEAR_TASK' });
      return;
    }
    const key = `${state.personImage.id}:${wornId}`;
    const taskMatches = !!state.task && state.task.garmentId === wornId;
    if (tryOnKeyRef.current === key && (state.step === 'generating' || state.step === 'done')) return;
    if (state.step === 'error' && taskMatches) return;
    void startPersonTryOn(state.personImage, state.detection, wornId);
  }, [modelMode, machine.wornGarmentId, upload.step, upload.task, startPersonTryOn]);

  /* ------------------------------ 撤销 / 重置 / 错误处理 ------------------------------ */

  const undo = useCallback(() => {
    const cur = machineRef.current;
    if (!cur.history.length) {
      pushToast('info', '没有可以撤销的步骤');
      return;
    }
    dispatch({ type: 'UNDO' });
    pushToast('info', '已撤销，回到上一套');
  }, [pushToast]);

  const reset = useCallback(() => {
    const session = dragRef.current;
    if (session) endDragCleanup();
    const inter = interactionRef.current;
    inter.pointer.active = false;
    inter.near = false;
    inter.held = null;
    inter.pickedGarment = false;
    fitStartRef.current = null;
    setShowBefore(false);
    setAfterShot(null);
    dispatch({ type: 'RESET' });
    stageApiRef.current?.resetCamera();
    pushToast('info', '已重置试穿');
  }, [endDragCleanup, pushToast]);

  const retryFit = useCallback(() => {
    const cur = machineRef.current;
    const id = cur.lastFailedGarmentId;
    if (id) {
      clearGarmentError(id);
      const up = uploadRef.current;
      const onPerson = modelModeRef.current === 'person' && !!up.personImage && !!up.detection;
      const wornScale = onPerson && up.personImage && up.detection
        ? computePersonStageLayout(up.personImage.width / up.personImage.height, up.detection.bodyBox).garment.scale
        : 1;
      fitStartRef.current = {
        position: [0.95, 0.35, 1.2],
        rotation: [0.06, -0.55, -0.2],
        scale: wornScale * 0.82,
      };
    }
    dispatch({ type: 'RETRY_FIT' });
  }, [clearGarmentError]);

  const dismissError = useCallback(() => {
    dispatch({ type: 'CLEAR_ERROR' });
  }, []);

  /* ------------------------------ 3D 截图：试穿前 / 试穿后 ------------------------------ */

  // 默认模特未穿衣服时截一张「试穿前」
  useEffect(() => {
    if (modelState.status !== 'ready' || personActive || machine.phase !== 'idle' || showBefore) return;
    const timer = window.setTimeout(() => {
      const shot = captureStage('image/jpeg', 0.86);
      if (shot) setBeforeShot(shot);
    }, 520);
    return () => window.clearTimeout(timer);
  }, [modelState.status, personActive, machine.phase, showBefore, captureStage]);

  // 每次上身完成后截一张「试穿后」（等待一帧渲染 + 布料稍微稳定）
  useEffect(() => {
    if (machine.phase !== 'worn' || !machine.wornGarmentId) {
      if (machine.phase !== 'worn') setAfterShot(null);
      return;
    }
    let cancelled = false;
    const timer = window.setTimeout(() => {
      const shot = captureStage('image/jpeg', 0.9);
      if (!cancelled && shot) setAfterShot(shot);
    }, 300);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [machine.phase, machine.wornGarmentId, machine.fittingToken, personActive, captureStage]);

  /* ------------------------------ 保存 / 下载 / 灵感册 ------------------------------ */

  const saveCurrentLook = useCallback(async () => {
    const cur = machineRef.current;
    const garment = getGarment(cur.wornGarmentId);
    if (!garment || cur.phase !== 'worn') {
      pushToast('info', '先为她穿上一件衣服，再保存造型');
      return;
    }
    setExporting(true);
    try {
      const shot = captureStage('image/png');
      if (!shot) throw new Error('3D 舞台截图失败，请重试');
      const thumb = await resizeDataUrl(shot, 360, 'image/jpeg', 0.74);
      const result = addLook({
        garmentId: garment.id,
        garmentName: garment.name,
        modelLabel: personActiveRef.current ? '我的照片 · 真人试穿' : `${DEFAULT_MODEL.name} · 默认模特`,
        thumb,
      });
      setLookbook(result.items);
      if (result.ok) pushToast('success', `已保存到灵感册（${result.items.length}/${MAX_LOOKS}）`);
      else pushToast('error', result.error ?? '保存失败');
    } catch (error) {
      pushToast('error', errorMessage(error, '保存造型失败，请稍后重试。'));
    } finally {
      setExporting(false);
    }
  }, [captureStage, pushToast]);

  const downloadCurrentLook = useCallback(async () => {
    const cur = machineRef.current;
    const garment = getGarment(cur.wornGarmentId);
    if (!garment || cur.phase !== 'worn') {
      pushToast('info', '先为她穿上一件衣服，再下载试穿图');
      return;
    }
    setExporting(true);
    try {
      const shot = captureStage('image/png');
      if (!shot) throw new Error('3D 舞台截图失败，请重试');
      downloadBlob(dataUrlToBlob(shot), `mirra-3d-${garment.id}-${timestampSlug()}.png`);
      pushToast('success', '3D 试穿图已开始下载');
    } catch (error) {
      pushToast('error', errorMessage(error, '导出图片失败，请稍后重试。'));
    } finally {
      setExporting(false);
    }
  }, [captureStage, pushToast]);

  const removeSavedLook = useCallback(
    (id: string) => {
      setLookbook(deleteLook(id));
      pushToast('info', '已从灵感册移除');
    },
    [pushToast],
  );

  const downloadSavedLook = useCallback(
    (look: SavedLook) => {
      downloadDataUrl(look.thumb, `mirra-${look.garmentId}-${look.id}.jpg`);
      pushToast('success', '已开始下载保存的造型');
    },
    [pushToast],
  );

  const downloadPersonResult = useCallback(() => {
    const task = uploadRef.current.task;
    if (!task?.resultImage) {
      pushToast('info', '还没有生成好的真人试穿结果');
      return;
    }
    downloadDataUrl(task.resultImage, `mirra-tryon-${task.garmentId}-${timestampSlug()}.jpg`);
    pushToast('success', '试穿结果图已开始下载');
  }, [pushToast]);

  const setCompareHold = useCallback((hold: boolean) => setShowBefore(hold), []);
  const openLookbook = useCallback(() => setLookbookOpen(true), []);
  const closeLookbook = useCallback(() => setLookbookOpen(false), []);

  /* ------------------------------ 卸载清理 / 调试接口 ------------------------------ */

  useEffect(() => {
    const timers = timersRef.current;
    const onPageHide = () => disposeAssetCache();
    window.addEventListener('pagehide', onPageHide);
    return () => {
      for (const timer of timers) window.clearTimeout(timer);
      detachListeners();
      window.removeEventListener('pagehide', onPageHide);
      disposeAssetCache();
    };
  }, [detachListeners]);

  useEffect(() => {
    (window as unknown as { __MIRRA_DEBUG__?: unknown }).__MIRRA_DEBUG__ = {
      getState: () => {
        const cur = machineRef.current;
        const inter = interactionRef.current;
        return {
          phase: cur.phase,
          wornGarmentId: cur.wornGarmentId,
          dragGarmentId: cur.dragGarmentId,
          fittingToken: cur.fittingToken,
          error: cur.error,
          near: inter.near,
          held: !!inter.held,
          dragging: !!dragRef.current?.active,
          modelStatus: modelStateRef.current.status,
          modelProgress: modelStateRef.current.progress,
          modelError: modelStateRef.current.error,
          personActive: personActiveRef.current,
          garmentErrors: Object.keys(garmentErrorsRef.current),
          garmentReloadKeys: garmentReloadKeysRef.current,
          uploadStep: uploadRef.current.step,
          taskStatus: uploadRef.current.task?.status ?? null,
          hasResult: !!uploadRef.current.task?.resultImage,
          webglOk,
          lowPerf: perf.lowPerf,
          hasStageApi: !!stageApiRef.current,
          camera: stageApiRef.current?.getCamera() ?? null,
          showBefore: showBeforeRef.current,
        };
      },
      /** 调试用：直接截取当前 3D 舞台（与导出/对比用的是同一份 Canvas 截图） */
      capture: (mime = 'image/png', quality?: number) => stageApiRef.current?.capture(mime, quality) ?? null,
    };
    return () => {
      delete (window as unknown as { __MIRRA_DEBUG__?: unknown }).__MIRRA_DEBUG__;
    };
  }, [webglOk, perf.lowPerf]);

  const uploadBusy = isUploadBusy(upload);

  return {
    // 状态机
    machine,
    phase: machine.phase,
    error: machine.error,
    wornGarment,
    currentGarment,
    canUndo,
    canExport,
    showBefore,
    toasts,
    lookbook,
    lookbookOpen,
    exporting,
    // 3D 舞台
    perf,
    webglOk,
    modelState,
    modelRetryKey,
    garmentReloadKeys,
    garmentErrors,
    interactionRef,
    fitStartRef,
    stageApiRef,
    stageWrapRef,
    beforeShot,
    afterShot,
    person,
    // 上传流程
    upload,
    uploadBusy,
    uploadProgress: uploadOverallProgress(upload),
    personActive,
    // 服务信息
    providerLabel: aiServiceInfo.label,
    isMock: aiServiceInfo.isMock,
    faultInjection,
    // 操作
    beginDrag,
    onStageGarmentPick,
    quickFit,
    undo,
    reset,
    retryFit,
    dismissError,
    handleModelProgress,
    handleModelReady,
    handleModelError,
    retryModel,
    handleGarmentError,
    handleFittingDone,
    handleZoneChange,
    saveCurrentLook,
    downloadCurrentLook,
    removeSavedLook,
    downloadSavedLook,
    downloadPersonResult,
    handleUploadFile,
    retryUpload,
    useSamplePhoto,
    restoreDefaultModel,
    setFaultInjection,
    setCompareHold,
    openLookbook,
    closeLookbook,
    pushToast,
    garments: GARMENTS,
  };
}

export type FittingRoomController = ReturnType<typeof useFittingRoom>;
export type { FittingState } from '../state/fittingMachine';
export type { UploadFlowState } from '../state/uploadFlow';
