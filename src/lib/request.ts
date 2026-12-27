import { isAxiosError, type AxiosResponse } from "axios";
import toast from "react-hot-toast";
import type { UserDTO } from "../interface/user.dto";

export type errorResponse = {
  field: string;
  message: string;
}[];

type ApiResponse<T = unknown> = {
  user: UserDTO | null;
  success: boolean;
  message?: string;
  data?: T;
  result?: T;
  errors?: errorResponse;
};

export type ApiError = {
  message?: string;
  response?: {
    status?: number; // undefined when the server was never reached
    data?: {
      message?: string;
      errors?: errorResponse;
    };
  };
};

type HandleRequestParams<T> = {
  request: () => Promise<AxiosResponse<ApiResponse<T>>>;
  onSuccess?: (data: ApiResponse<T>) => void;
  onError?: (error: ApiError) => void;
  showToast?: boolean;
};

type HandleRequestResult<T> =
  | { success: true; data: ApiResponse<T> }
  | { success: false; errors?: errorResponse };

// Gives every failure the same shape
const toApiError = (error: unknown): ApiError => {
  if (!isAxiosError<ApiResponse>(error)) {
    return { message: "Something went wrong" };
  }

  if (!error.response) {
    return { message: "Network error. Please check your connection." };
  }

  const { status, data } = error.response;
  const message = data?.message || "Something went wrong";
  return {
    message,
    response: { status, data: { message, errors: data?.errors } },
  };
};

export const handleRequest = async <T = unknown>({
  request,
  onSuccess,
  onError,
  showToast = true,
}: HandleRequestParams<T>): Promise<HandleRequestResult<T>> => {
  const fail = (error: ApiError): HandleRequestResult<T> => {
    const message = error.response?.data?.message || error.message;
    // A fixed id stops identical errors from stacking up
    if (showToast) toast.error(message!, { id: message });
    onError?.(error);
    return { success: false, errors: error.response?.data?.errors };
  };

  let response: AxiosResponse<ApiResponse<T>>;
  try {
    response = await request();
  } catch (error) {
    return fail(toApiError(error));
  }

  const { data, status } = response;

  // A 2xx response that still reports failure
  if (!data.success) {
    const message = data.message || "Something went wrong";
    return fail({
      message,
      response: { status, data: { message, errors: data.errors } },
    });
  }

  if (showToast) toast.success(data.message || "Success");
  // Outside the try, so a bug in onSuccess isn't reported as a network error
  onSuccess?.(data);
  return { success: true, data };
};