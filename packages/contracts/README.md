# 共享 API 契约

已实现 API_PREFIX、success/error envelope、基础错误码、HealthStatus 和健康响应类型判断。导出真实 dist 入口，无 NestJS、React 或 ORM 依赖；仅传输契约，不暴露数据库模型。

模块实施时逐轮补充 DTO 和运行时校验。财务金额必须保持十进制字符串；00 没有提前定义或实现账务接口。详见[API通则](../../docs/architecture/api-conventions.md)。


01新增auth.ts：Zod严格输入schema、邀请码规范化、TokenPair/AuthContext/AuthConfiguration和稳定Auth错误码。Zod是无平台运行库，契约仍不含Nest/Taro/ORM模型。服务端只信任自己的code交换和数据库归属，不信任前端传入身份或角色。
