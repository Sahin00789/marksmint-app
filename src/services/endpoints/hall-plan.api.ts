import { apiClient } from '../api-client.js';
import type { ExamHallRoom, ExamHallRoomInput } from '../../types/domain.js';
import { unwrap } from './envelope.js';

export const hallPlanApi = {
  list: (examinationId: string) =>
    unwrap<ExamHallRoom[]>(apiClient.get('/hall-plan/rooms', { params: { examinationId } })),
  create: (examinationId: string, body: ExamHallRoomInput) =>
    unwrap<ExamHallRoom>(apiClient.post('/hall-plan/rooms', { examinationId, ...body })),
  update: (id: string, body: ExamHallRoomInput) =>
    unwrap<ExamHallRoom>(apiClient.patch(`/hall-plan/rooms/${id}`, body)),
  remove: (id: string) =>
    unwrap<{ id: string }>(apiClient.delete(`/hall-plan/rooms/${id}`)),
};
