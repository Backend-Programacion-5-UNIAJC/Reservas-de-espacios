# Códigos de error de la API

Las respuestas de error usan `{ "error": { "code", "message", "details" } }`.

| HTTP | Código | Significado |
|---|---|---|
| 400 | `VALIDATION_ERROR` | El cuerpo, los parámetros o la búsqueda no cumplen el esquema. |
| 400 | `INVALID_JSON` | El cuerpo de la solicitud no es JSON válido. |
| 401 | `TOKEN_MISSING` | Falta el token para una ruta protegida. |
| 401 | `TOKEN_INVALID` | El token expiró o no es válido. |
| 401 | `INVALID_CREDENTIALS` | Correo o contraseña incorrectos. |
| 403 | `FORBIDDEN` | El rol no permite realizar la acción. |
| 403 | `NOT_COURSE_OWNER` | El instructor no es propietario del curso. |
| 403 | `NOT_ENROLLMENT_OWNER` | El estudiante no es propietario de la matrícula. |
| 403 | `INSTRUCTOR_PROFILE_REQUIRED` | El usuario con rol INSTRUCTOR no tiene perfil docente. |
| 403 | `NOT_RESERVATION_OWNER` | El usuario no es propietario de la reserva. |
| 404 | `ROUTE_NOT_FOUND` | La ruta solicitada no existe. |
| 404 | `SPACE_NOT_FOUND` | No se encontró el espacio. |
| 404 | `COURSE_NOT_FOUND` | No se encontró el curso. |
| 404 | `INSTRUCTOR_NOT_FOUND` | No se encontró el instructor. |
| 404 | `STUDENT_NOT_FOUND` | La cuenta no tiene perfil de estudiante. |
| 404 | `ENROLLMENT_NOT_FOUND` | No se encontró la matrícula. |
| 404 | `RESERVATION_NOT_FOUND` | No se encontró la reserva. |
| 404 | `USER_NOT_FOUND` | No se encontró el usuario asociado al token. |
| 409 | `EMAIL_TAKEN` | El correo ya está registrado. |
| 409 | `SPACE_CODE_TAKEN` | El código del espacio ya está registrado. |
| 409 | `SPACE_HAS_RESERVATIONS` | No se elimina un espacio con reservas registradas. |
| 409 | `COURSE_HAS_ENROLLMENTS` | No se elimina un curso con matrículas registradas. |
| 409 | `CAPACITY_BELOW_ENROLLMENTS` | La capacidad del curso no puede ser menor que las matrículas activas. |
| 409 | `COURSE_FULL` | El curso no tiene cupos disponibles. |
| 409 | `ALREADY_ENROLLED` | El estudiante ya está matriculado en el curso. |
| 409 | `ALREADY_CANCELLED` | La matrícula ya estaba cancelada. |
| 409 | `INSTRUCTOR_HAS_COURSES` | No se elimina un instructor con cursos asignados. |
| 409 | `INSTRUCTOR_HAS_RESERVATIONS` | No se elimina un instructor con reservas registradas. |
| 409 | `INSTRUCTOR_HAS_ENROLLMENTS` | No se elimina un instructor con matrículas registradas. |
| 409 | `SPACE_INACTIVE` | El espacio está inactivo y no admite reservas. |
| 409 | `TIME_SLOT_UNAVAILABLE` | El espacio ya tiene una reserva que se cruza con ese horario. |
| 409 | `RESERVATION_ALREADY_CANCELLED` | La reserva ya estaba cancelada. |
| 429 | `TOO_MANY_REQUESTS` | Se superaron 10 intentos fallidos de login en 15 minutos. |
| 500 | `INTERNAL_ERROR` | Error inesperado; en producción no se exponen detalles internos. |
