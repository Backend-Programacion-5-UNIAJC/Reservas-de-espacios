export const swaggerSpec = {
  openapi: '3.0.3',
  info: {
    title: 'Reserva de Espacios API',
    version: '1.0.0',
    description: 'API para consultar espacios y gestionar reservas sin cruces de horario.',
  },
  servers: [{ url: '/' }],
  components: {
    securitySchemes: {
      bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' },
    },
    schemas: {
      Error: {
        type: 'object',
        properties: {
          error: {
            type: 'object',
            properties: {
              code: { type: 'string' },
              message: { type: 'string' },
              details: { type: 'array', items: { type: 'object' } },
            },
          },
        },
      },
      Space: {
        type: 'object',
        required: ['id', 'code', 'name', 'location', 'capacity', 'isActive'],
        properties: {
          id: { type: 'integer' },
          code: { type: 'string', example: 'AULA-101' },
          name: { type: 'string' },
          location: { type: 'string' },
          capacity: { type: 'integer', minimum: 1 },
          isActive: { type: 'boolean' },
        },
      },
      SpaceInput: {
        type: 'object',
        required: ['code', 'name', 'location', 'capacity'],
        properties: {
          code: { type: 'string', example: 'AULA-101' },
          name: { type: 'string' },
          location: { type: 'string' },
          capacity: { type: 'integer', minimum: 1 },
        },
      },
      Course: {
        type: 'object',
        required: ['id', 'title', 'capacity'],
        properties: {
          id: { type: 'integer' },
          title: { type: 'string' },
          capacity: { type: 'integer', minimum: 1 },
          instructorId: { type: 'integer', nullable: true },
          instructor: { type: 'object', nullable: true },
          enrolled: { type: 'integer' },
        },
      },
      CourseInput: {
        type: 'object',
        required: ['title', 'capacity'],
        properties: {
          title: { type: 'string', example: 'Desarrollo web' },
          capacity: { type: 'integer', minimum: 1 },
          instructorId: { type: 'integer', nullable: true },
        },
      },
      CourseUpdate: {
        type: 'object',
        properties: {
          title: { type: 'string' },
          capacity: { type: 'integer', minimum: 1 },
          instructorId: { type: 'integer', nullable: true },
        },
        minProperties: 1,
      },
      EnrollmentInput: {
        type: 'object',
        required: ['courseId'],
        properties: { courseId: { type: 'integer', minimum: 1 } },
      },
      Instructor: {
        type: 'object',
        required: ['id', 'name', 'email', 'userId'],
        properties: {
          id: { type: 'integer' },
          name: { type: 'string' },
          email: { type: 'string', format: 'email' },
          userId: { type: 'integer' },
        },
      },
      InstructorInput: {
        type: 'object',
        required: ['name', 'email', 'password'],
        properties: {
          name: { type: 'string' },
          email: { type: 'string', format: 'email' },
          password: { type: 'string', format: 'password', minLength: 8 },
        },
      },
      ReservationInput: {
        type: 'object',
        required: ['spaceId', 'startAt', 'endAt'],
        properties: {
          spaceId: { type: 'integer' },
          startAt: { type: 'string', format: 'date-time' },
          endAt: { type: 'string', format: 'date-time' },
        },
      },
    },
  },
  paths: {
    '/health': {
      get: { summary: 'Estado de la API', responses: { '200': { description: 'Disponible' } } },
    },
    '/auth/register': {
      post: {
        summary: 'Registrar un estudiante con perfil asociado',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['name', 'email', 'password'],
                properties: {
                  name: { type: 'string' },
                  email: { type: 'string', format: 'email' },
                  password: { type: 'string', format: 'password' },
                },
              },
            },
          },
        },
        responses: {
          '201': { description: 'Cuenta creada como STUDENT con perfil asociado' },
          '400': { description: 'Datos inválidos' },
          '409': { description: 'Correo existente' },
        },
      },
    },
    '/auth/login': {
      post: {
        summary: 'Iniciar sesión y obtener JWT',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['email', 'password'],
                properties: {
                  email: { type: 'string', format: 'email' },
                  password: { type: 'string', format: 'password' },
                },
              },
            },
          },
        },
        responses: {
          '200': { description: 'Token creado' },
          '401': { description: 'Credenciales inválidas' },
          '429': { description: 'Límite de intentos excedido' },
        },
      },
    },
    '/auth/me': {
      get: {
        summary: 'Consultar usuario autenticado',
        security: [{ bearerAuth: [] }],
        responses: { '200': { description: 'Usuario actual' }, '401': { description: 'No autenticado' } },
      },
    },
    '/courses': {
      get: {
        summary: 'Buscar y paginar cursos',
        parameters: [
          { in: 'query', name: 'search', schema: { type: 'string' } },
          { in: 'query', name: 'page', schema: { type: 'integer', default: 1 } },
          { in: 'query', name: 'limit', schema: { type: 'integer', default: 20 } },
        ],
        responses: { '200': { description: 'Lista de cursos; incluye X-Total-Count' } },
      },
      post: {
        summary: 'Crear curso (INSTRUCTOR o ADMIN)',
        security: [{ bearerAuth: [] }],
        requestBody: {
          required: true,
          content: { 'application/json': { schema: { $ref: '#/components/schemas/CourseInput' } } },
        },
        responses: {
          '201': { description: 'Curso creado y asignado al instructor autenticado o al indicado por ADMIN' },
          '403': { description: 'Rol sin permiso' },
        },
      },
    },
    '/courses/{id}': {
      get: {
        summary: 'Consultar un curso',
        parameters: [{ in: 'path', name: 'id', required: true, schema: { type: 'integer' } }],
        responses: { '200': { description: 'Curso' }, '404': { description: 'No encontrado' } },
      },
      patch: {
        summary: 'Actualizar curso (propietario o ADMIN)',
        security: [{ bearerAuth: [] }],
        parameters: [{ in: 'path', name: 'id', required: true, schema: { type: 'integer' } }],
        requestBody: {
          required: true,
          content: { 'application/json': { schema: { $ref: '#/components/schemas/CourseUpdate' } } },
        },
        responses: {
          '200': { description: 'Curso actualizado' },
          '403': { description: 'No tiene permiso para modificar este curso' },
          '409': { description: 'Capacidad menor a las matrículas activas' },
        },
      },
      delete: {
        summary: 'Eliminar curso sin matrículas (propietario o ADMIN)',
        security: [{ bearerAuth: [] }],
        parameters: [{ in: 'path', name: 'id', required: true, schema: { type: 'integer' } }],
        responses: { '204': { description: 'Curso eliminado' }, '409': { description: 'El curso tiene matrículas' } },
      },
    },
    '/instructors': {
      get: {
        summary: 'Buscar y paginar instructores (ADMIN)',
        security: [{ bearerAuth: [] }],
        parameters: [
          { in: 'query', name: 'search', schema: { type: 'string' } },
          { in: 'query', name: 'page', schema: { type: 'integer', default: 1 } },
          { in: 'query', name: 'limit', schema: { type: 'integer', default: 20 } },
        ],
        responses: { '200': { description: 'Lista de instructores; incluye X-Total-Count' }, '403': { description: 'Se requiere ADMIN' } },
      },
      post: {
        summary: 'Crear instructor y cuenta de acceso (ADMIN)',
        security: [{ bearerAuth: [] }],
        requestBody: {
          required: true,
          content: { 'application/json': { schema: { $ref: '#/components/schemas/InstructorInput' } } },
        },
        responses: { '201': { description: 'Instructor creado' }, '409': { description: 'Correo existente' } },
      },
    },
    '/instructors/{id}': {
      patch: {
        summary: 'Actualizar instructor (ADMIN)',
        security: [{ bearerAuth: [] }],
        parameters: [{ in: 'path', name: 'id', required: true, schema: { type: 'integer' } }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: { name: { type: 'string' }, email: { type: 'string', format: 'email' } },
                minProperties: 1,
              },
            },
          },
        },
        responses: { '200': { description: 'Instructor actualizado' }, '404': { description: 'No encontrado' } },
      },
      delete: {
        summary: 'Eliminar instructor sin cursos ni actividad (ADMIN)',
        security: [{ bearerAuth: [] }],
        parameters: [{ in: 'path', name: 'id', required: true, schema: { type: 'integer' } }],
        responses: {
          '204': { description: 'Instructor eliminado' },
          '403': { description: 'Se requiere ADMIN' },
          '409': { description: 'El instructor tiene cursos o actividad asociada' },
        },
      },
    },
    '/enrollments': {
      post: {
        summary: 'Matricular un estudiante en un curso (STUDENT)',
        security: [{ bearerAuth: [] }],
        requestBody: {
          required: true,
          content: { 'application/json': { schema: { $ref: '#/components/schemas/EnrollmentInput' } } },
        },
        responses: {
          '201': { description: 'Matrícula confirmada' },
          '403': { description: 'Se requiere perfil STUDENT' },
          '404': { description: 'Curso o perfil de estudiante no encontrado' },
          '409': { description: 'Curso lleno o matrícula duplicada' },
        },
      },
    },
    '/enrollments/mine': {
      get: {
        summary: 'Listar matrículas propias (STUDENT)',
        security: [{ bearerAuth: [] }],
        responses: { '200': { description: 'Matrículas del estudiante autenticado' }, '403': { description: 'Se requiere STUDENT' } },
      },
    },
    '/enrollments/course/{id}': {
      get: {
        summary: 'Listar estudiantes matriculados (instructor propietario o ADMIN)',
        security: [{ bearerAuth: [] }],
        parameters: [{ in: 'path', name: 'id', required: true, schema: { type: 'integer' } }],
        responses: { '200': { description: 'Matrículas confirmadas del curso' }, '403': { description: 'No tiene permiso para ver el curso' } },
      },
    },
    '/enrollments/{id}/cancel': {
      patch: {
        summary: 'Cancelar matrícula propia (STUDENT)',
        security: [{ bearerAuth: [] }],
        parameters: [{ in: 'path', name: 'id', required: true, schema: { type: 'integer' } }],
        responses: {
          '200': { description: 'Matrícula cancelada' },
          '403': { description: 'No es propietario de la matrícula' },
          '404': { description: 'Matrícula no encontrada' },
          '409': { description: 'La matrícula ya estaba cancelada' },
        },
      },
    },
    '/spaces': {
      get: {
        summary: 'Buscar y paginar espacios',
        parameters: [
          { in: 'query', name: 'search', schema: { type: 'string' } },
          { in: 'query', name: 'page', schema: { type: 'integer', default: 1 } },
          { in: 'query', name: 'limit', schema: { type: 'integer', default: 20 } },
        ],
        responses: {
          '200': { description: 'Lista de espacios; incluye X-Total-Count' },
          '400': { description: 'Consulta inválida' },
        },
      },
      post: {
        summary: 'Crear un espacio (ADMIN)',
        security: [{ bearerAuth: [] }],
        requestBody: {
          required: true,
          content: { 'application/json': { schema: { $ref: '#/components/schemas/SpaceInput' } } },
        },
        responses: {
          '201': { description: 'Espacio creado' },
          '403': { description: 'Se requiere ADMIN' },
          '409': { description: 'Código de espacio duplicado' },
        },
      },
    },
    '/spaces/{id}': {
      get: {
        summary: 'Consultar un espacio',
        parameters: [{ in: 'path', name: 'id', required: true, schema: { type: 'integer' } }],
        responses: { '200': { description: 'Espacio' }, '404': { description: 'No encontrado' } },
      },
      patch: {
        summary: 'Actualizar un espacio (ADMIN)',
        security: [{ bearerAuth: [] }],
        parameters: [{ in: 'path', name: 'id', required: true, schema: { type: 'integer' } }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  code: { type: 'string' },
                  name: { type: 'string' },
                  location: { type: 'string' },
                  capacity: { type: 'integer', minimum: 1 },
                  isActive: { type: 'boolean' },
                },
                minProperties: 1,
              },
            },
          },
        },
        responses: { '200': { description: 'Espacio actualizado' }, '403': { description: 'Se requiere ADMIN' } },
      },
      delete: {
        summary: 'Eliminar espacio sin reservas (ADMIN)',
        security: [{ bearerAuth: [] }],
        parameters: [{ in: 'path', name: 'id', required: true, schema: { type: 'integer' } }],
        responses: {
          '204': { description: 'Espacio eliminado' },
          '403': { description: 'Se requiere ADMIN' },
          '409': { description: 'El espacio tiene reservas' },
        },
      },
    },
    '/reservations': {
      post: {
        summary: 'Reservar un espacio en un intervalo',
        security: [{ bearerAuth: [] }],
        requestBody: {
          required: true,
          content: { 'application/json': { schema: { $ref: '#/components/schemas/ReservationInput' } } },
        },
        responses: {
          '201': { description: 'Reserva confirmada' },
          '400': { description: 'Fechas inválidas o pasadas' },
          '401': { description: 'No autenticado' },
          '404': { description: 'Espacio no encontrado' },
          '409': { description: 'Espacio inactivo u horario ocupado' },
        },
      },
    },
    '/reservations/mine': {
      get: {
        summary: 'Listar mis reservas',
        security: [{ bearerAuth: [] }],
        responses: { '200': { description: 'Reservas del usuario autenticado' } },
      },
    },
    '/reservations/space/{id}': {
      get: {
        summary: 'Consultar reservas activas de un espacio (ADMIN)',
        security: [{ bearerAuth: [] }],
        parameters: [{ in: 'path', name: 'id', required: true, schema: { type: 'integer' } }],
        responses: { '200': { description: 'Reservas activas' }, '403': { description: 'Se requiere ADMIN' } },
      },
    },
    '/reservations/{id}/cancel': {
      patch: {
        summary: 'Cancelar reserva propia (o cualquier reserva como ADMIN)',
        security: [{ bearerAuth: [] }],
        parameters: [{ in: 'path', name: 'id', required: true, schema: { type: 'integer' } }],
        responses: {
          '200': { description: 'Reserva cancelada' },
          '403': { description: 'No es propietario' },
          '404': { description: 'Reserva no encontrada' },
          '409': { description: 'La reserva ya estaba cancelada' },
        },
      },
    },
  },
};
